// Mixed visitor/agent Live Chat load test. Runs only against guarded synthetic staging data.
// Includes an unmeasured warm-up phase and independent measured rounds to reduce cold-start/cache bias.
// Visitor polls refresh last_visitor_seen_at (a deliberate presence heartbeat); no messages or tickets are created.
import { createHash } from 'node:crypto';
import { classifyBenchmarkSql, normalizeSqlForFingerprint, sanitizeSqlTemplate } from './staging-sql-diagnostics.js';
import { getPool, withOrg } from '../src/db.js';
import { pollChat, chatToken, agentInbox } from '../src/chat.js';
import { logged } from '../src/log.js';

const rawUrl = process.env.STAGING_DATABASE_URL;
const orgIds = [...new Set(String(process.env.STAGING_ORG_IDS || '').split(',').map(x => x.trim()).filter(Boolean))];
const profile = String(process.env.STAGING_BENCH_PROFILE || 'smoke').toLowerCase();
// Each independent runner receives a stable fixture slot so concurrent instances never
// heartbeat the same visitor conversations. Single-instance runs use slot 1.
const benchInstance = Number(process.env.BENCH_INSTANCE || 1);
const runRotation = Number(process.env.GITHUB_RUN_ID || 0) % 3;
const fixtureSlot = ((benchInstance - 1 + runRotation) % 3) + 1;
const profiles = { smoke: { concurrency: 5, rounds: 2 }, standard: { concurrency: 15, rounds: 3 }, stress: { concurrency: 30, rounds: 3 } };
const baseSettings = profiles[profile];
const concurrencyOverride = process.env.STAGING_BENCH_CONCURRENCY == null ? null : Number(process.env.STAGING_BENCH_CONCURRENCY);
const settings = baseSettings && {
  ...baseSettings,
  concurrency: concurrencyOverride == null ? baseSettings.concurrency : concurrencyOverride
};
const percentile = (values, p) => values[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
const round = n => Number(n.toFixed(1));
const sortedStats = values => {
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted.length ? { samples: sorted.length, p50_ms: round(percentile(sorted,.5)), p95_ms: round(percentile(sorted,.95)), p99_ms: round(percentile(sorted,.99)), max_ms: round(sorted.at(-1)) } : { samples: 0, p50_ms: null, p95_ms: null, p99_ms: null, max_ms: null };
};

function validateTarget(value) {
  if (!value) throw new Error('STAGING_DATABASE_URL is required.');
  let url; try { url = new URL(value); } catch { throw new Error('STAGING_DATABASE_URL must be a valid PostgreSQL URL.'); }
  if (!['postgres:','postgresql:'].includes(url.protocol)) throw new Error('STAGING_DATABASE_URL must use postgres:// or postgresql://.');
  const host=url.hostname.toLowerCase(), dbName=decodeURIComponent(url.pathname.slice(1)).toLowerCase();
  if (!host.endsWith('.neon.tech') || !host.includes('-pooler')) throw new Error('Refusing to run: use the dedicated Neon pooled staging connection string.');
  if (!/(^|[_-])(staging|stage|test)([_-]|$)/.test(dbName)) throw new Error('Refusing to run: database name must contain staging, stage, or test.');
  if (!settings || !Number.isInteger(settings.concurrency) || settings.concurrency < 1 || settings.concurrency > 30) throw new Error('STAGING_BENCH_PROFILE must be smoke, standard, or stress; concurrency override must be an integer from 1 to 30.');
  if (orgIds.length<2 || orgIds.length>30) throw new Error('STAGING_ORG_IDS must contain 2–30 synthetic staging workspace IDs.');
  if (!Number.isInteger(benchInstance) || benchInstance < 1 || benchInstance > 3) throw new Error('BENCH_INSTANCE must be an integer from 1 to 3.');
  return { host, dbName };
}
const target=validateTarget(rawUrl);
// Capture the structured transaction-stage events emitted by the production withOrg wrapper.
// The workflow sets the sample rate to 100% so these percentiles describe this controlled run.
const transactionStageFields=['acquire_ms','tenant_setup_ms','application_work_ms','commit_ms','release_ms','total_ms'];
const transactionStageSamples=Object.fromEntries(transactionStageFields.map(field=>[field,[]]));
const transactionOutcomes={success:0,error:0};
const requestLifecycleFields=['handler_ms','db_transactions','db_transaction_ms','db_acquire_ms','db_sql_queries','db_sql_ms','outside_db_ms'];
const requestLifecycleSamples={benchmark_visitor_poll:Object.fromEntries(requestLifecycleFields.map(field=>[field,[]])),benchmark_agent_inbox:Object.fromEntries(requestLifecycleFields.map(field=>[field,[]]))};
const chatPollStageFields=['live_org_ms','cache_hit','cache_shared','org_lookup_ms','entitlement_lookup_ms','settings_lookup_ms','hmac_check_ms','tenant_transaction_ms','total_ms'];
const chatPollStageSamples=Object.fromEntries(chatPollStageFields.filter(field=>!['cache_hit','cache_shared'].includes(field)).map(field=>[field,[]]));
const chatPollCache={hit:0,shared:0,miss:0};
const entitlementCache={hit:0,miss:0,error:0,miss_cached:0,miss_not_cached:0,expired:0,invalidate_workspace:0,invalidate_all:0,read_ms:[],hit_age_ms:[],expired_age_ms:[]};
const originalConsoleLog=console.log.bind(console);
console.log=(...args)=>{
  if(typeof args[0]==='string'){
    try{
      const event=JSON.parse(args[0]);
      if(event?.event==='db_transaction_timing'){
        transactionOutcomes[event.outcome==='error'?'error':'success']++;
        for(const field of transactionStageFields){const value=Number(event[field]);if(Number.isFinite(value))transactionStageSamples[field].push(value);}
      }
      if(event?.event==='request_lifecycle_timing' && requestLifecycleSamples[event.fn]){
        for(const field of requestLifecycleFields){const value=Number(event[field]);if(Number.isFinite(value))requestLifecycleSamples[event.fn][field].push(value);}
      }
      if(event?.event==='chat_poll_stage_timing'){
        if(event.cache_hit===true)chatPollCache.hit++;else if(event.cache_shared===true)chatPollCache.shared++;else if(event.cache_hit===false)chatPollCache.miss++;
        for(const field of Object.keys(chatPollStageSamples)){const value=Number(event[field]);if(Number.isFinite(value))chatPollStageSamples[field].push(value);}
      }
      if(event?.event==='entitlement_cache_timing'){
        if(event.action==='lookup' && ['hit','miss','error'].includes(event.outcome)){
          entitlementCache[event.outcome]++;
          if(event.outcome==='hit'){
            const ageMs=Number(event.age_ms);
            if(Number.isFinite(ageMs))entitlementCache.hit_age_ms.push(ageMs);
          }
          if(event.outcome==='miss'){
            if(event.cached===true)entitlementCache.miss_cached++;
            else entitlementCache.miss_not_cached++;
            const expiredAgeMs=event.expired_age_ms==null?NaN:Number(event.expired_age_ms);
            if(Number.isFinite(expiredAgeMs)){
              entitlementCache.expired++;
              entitlementCache.expired_age_ms.push(expiredAgeMs);
            }
          }
          if(event.outcome==='miss' || event.outcome==='error'){
            const readMs=Number(event.read_ms);
            if(Number.isFinite(readMs))entitlementCache.read_ms.push(readMs);
          }
        }
        if(event.action==='invalidate'){
          const key=event.scope==='all'?'invalidate_all':'invalidate_workspace';
          entitlementCache[key]++;
        }
      }
    }catch{}
  }
  return originalConsoleLog(...args);
};
// Use the same singleton pool factory and SQL instrumentation as deployed application requests.
const pool=getPool(rawUrl);
const connectWait=[], connectionLease=[], leaseStarted=new WeakMap(), querySamples=new Map(), transactionSamples={setup:[],control:[]}, telemetryWrites=[], connect=pool.connect.bind(pool);
function finishLease(client) {
  const started=leaseStarted.get(client);
  if(started===undefined)return;
  connectionLease.push(performance.now()-started);
  leaseStarted.delete(client);
}
// node-postgres emits acquire/release for both callback and promise connect() overloads.
pool.on('acquire',client=>leaseStarted.set(client,performance.now()));
pool.on('release',(error,client)=>finishLease(client));
function instrumentClient(client) {
  if(!client || client.__effdeskMixedQueryTiming)return;
  client.__effdeskMixedQueryTiming=true;
  const originalQuery=client.query.bind(client);
  client.query=(...queryArgs)=>{
    const input=queryArgs[0],sql=typeof input==='string'?input:input?.text||'';
    const telemetry=/performance_(?:minute|query_minute|vitals_minute)/i.test(sql);
    const sqlClass=telemetry?'telemetry':classifyBenchmarkSql(sql);
    const fingerprint=telemetry||sqlClass!=='query'?'':createHash('sha256').update(normalizeSqlForFingerprint(sql)).digest('hex').slice(0,12);
    const sqlTemplate=telemetry||sqlClass!=='query'?'':sanitizeSqlTemplate(sql),started=performance.now();
    const record=error=>{
      const elapsed=performance.now()-started;
      if(telemetry){telemetryWrites.push(elapsed);return;}
      if(sqlClass==='transaction_setup'){transactionSamples.setup.push(elapsed);return;}
      if(sqlClass==='transaction_control'){transactionSamples.control.push(elapsed);return;}
      let entry=querySamples.get(fingerprint);
      if(!entry){entry={durations:[],errors:0,sql_template:sqlTemplate};querySamples.set(fingerprint,entry);}
      entry.durations.push(elapsed);
      if(error)entry.errors++;
    };
    const callbackIndex=queryArgs.findIndex(value=>typeof value==='function');
    if(callbackIndex>=0){
      const callback=queryArgs[callbackIndex];
      queryArgs[callbackIndex]=function(error,...values){record(error);return callback(error,...values);};
      return originalQuery(...queryArgs);
    }
    try{
      const result=originalQuery(...queryArgs);
      return result&&typeof result.then==='function'
        ?result.then(value=>{record(null);return value;},error=>{record(error);throw error;})
        :result;
    }catch(error){record(error);throw error;}
  };
}
// Preserve node-postgres' two connect() overloads. The callback overload returns
// immediately and supplies the client later; awaiting it produces undefined.
pool.connect=function(...args){
  const started=performance.now();
  if(typeof args[0]==='function'){
    const callback=args[0];
    args[0]=(error,client,release)=>{
      connectWait.push(performance.now()-started);
      if(!error)instrumentClient(client);
      const trackedRelease=typeof release==='function'?(...releaseArgs)=>{finishLease(client);return release(...releaseArgs)}:release;
      return callback(error,client,trackedRelease);
    };
    return connect(...args);
  }
  return connect(...args).then(client=>{
    connectWait.push(performance.now()-started);
    instrumentClient(client);
    return client;
  });
};
const maxSamples={total:0,waiting:0};
const databaseWaitSamples=new Map();
let databaseWaitSampleCount=0;
let databaseWaitSampleErrors=0;
let databaseWaitSampling=false;
const databaseWaitSampleIntervalMs=Math.max(250,Number(process.env.STAGING_BENCH_DB_WAIT_SAMPLE_INTERVAL_MS)||1000);
async function sampleDatabaseWaits() {
  if(databaseWaitSampling)return;
  databaseWaitSampling=true;
  try {
    // Sample other sessions in this database, not this observer query itself.
    // Neon roles may restrict pg_stat_activity visibility; record that explicitly.
    const result=await pool.query(`select coalesce(wait_event_type,'none') as wait_event_type,
      coalesce(wait_event,'none') as wait_event, coalesce(state,'unknown') as state,
      count(*)::int as sessions
      from pg_stat_activity
      where datname=current_database() and pid<>pg_backend_pid()
      group by 1,2,3`);
    databaseWaitSampleCount++;
    for(const row of result.rows){
      const key=[row.wait_event_type,row.wait_event,row.state].join('|');
      databaseWaitSamples.set(key,(databaseWaitSamples.get(key)||0)+Number(row.sessions||0));
    }
  } catch(error) {
    databaseWaitSampleErrors++;
    if(databaseWaitSampleErrors===1) console.warn(JSON.stringify({event:'database_wait_sampling_unavailable',error:String(error?.message||error).slice(0,240)}));
  } finally { databaseWaitSampling=false; }
}
const syntheticEnv={EMAIL_TOKEN_SECRET:'effdesk-staging-mixed-chat-benchmark-only-secret-v1'};
const targets=[];
try {
  const checkAllFixtures=process.argv.includes('--check-all-fixtures');
  const fixtureSlots=checkAllFixtures?[1,2,3]:[fixtureSlot];
  const fixtureErrors=[];
  for (const orgId of orgIds) {
    const org=(await pool.query('select slug from "organization" where id=$1',[orgId])).rows[0];
    if(!org?.slug) {
      fixtureErrors.push(`Missing seeded staging workspace slug for ${orgId}`);
      continue;
    }
    for(const slot of fixtureSlots) {
      const visitorKey=`stg-visitor-${orgId}-benchmark-${slot}`;
      const fixture=await withOrg(pool,orgId,async client=>(await client.query(
        `select cc.id,cc.chat_number,(count(cm.id) filter (where cm.kind in ('requester','agent')))::int as message_count
         from chat_conversations cc
         left join chat_messages cm on cm.org_id=cc.org_id and cm.conversation_id=cc.id
         where cc.org_id=$1 and cc.visitor_key=$2
           and cc.status in ('open','pending','on_hold') and cc.chat_number is not null
         group by cc.id,cc.chat_number
         order by cc.id desc limit 1`,
        [orgId,visitorKey]
      )).rows[0]||null);
      if(!fixture) {
        fixtureErrors.push(`workspace=${orgId} slot=${slot}: active benchmark visitor fixture missing (${visitorKey})`);
        continue;
      }
      if(Number(fixture.message_count)<4) {
        fixtureErrors.push(`workspace=${orgId} slot=${slot}: expected at least 4 requester/agent messages, found ${fixture.message_count}`);
        continue;
      }
      if(!checkAllFixtures) {
        targets.push({orgId,slug:org.slug,number:Number(fixture.chat_number),token:chatToken(syntheticEnv,orgId,fixture.chat_number)});
      }
    }
  }
  if(fixtureErrors.length) {
    throw new Error(`Staging benchmark fixture preflight failed (${fixtureErrors.length} issue(s)):\\n- ${fixtureErrors.join('\\n- ')}\\nRe-run the Seed synthetic staging workspaces workflow, then retry.`);
  }
  if(checkAllFixtures) {
    console.log(JSON.stringify({message:'All benchmark fixtures are ready for three independent instances.',workspaces:orgIds.length,fixture_slots:[1,2,3],fixtures_verified:orgIds.length*3}));
    await pool.end();
    process.exit(0);
  }
  if(process.argv.includes('--check')) {
    console.log(JSON.stringify({message:'Mixed Live Chat benchmark staging target and fixtures are safe.',instance:benchInstance,workspaces:targets.length,distinct_fixture_slot:fixtureSlot,fixture_rotation:runRotation,fixtures_require_four_messages:true}));
    await pool.end();
    process.exit(0);
  }

  const scenarios=[
    {name:'visitor poll',logName:'benchmark_visitor_poll',path:'/api/chat/poll',run:t=>pollChat(pool,syntheticEnv,t.slug,t.number,t.token,0)},
    {name:'agent inbox',logName:'benchmark_agent_inbox',path:'/api/chat/agent/inbox',run:t=>agentInbox(pool,t.orgId,{view:'all',limit:50})}
  ];
  function buildTasks(rounds) {
    const tasks=[];
    for(let r=0;r<rounds;r++) for(const target of targets) {
      for(let n=0;n<3;n++) tasks.push({scenario:scenarios[0],target});
      tasks.push({scenario:scenarios[1],target});
    }
    return tasks;
  }
  async function executeTasks(tasks, concurrency, phase) {
    const samples=Object.fromEntries(scenarios.map(s=>[s.name,[]]));
    const failures=Object.fromEntries(scenarios.map(s=>[s.name,0]));
    let cursor=0;
    await Promise.all(Array.from({length:concurrency},async()=>{
      while(true) {
        const i=cursor++; if(i>=tasks.length)return;
        const task=tasks[i],at=performance.now();
        try {
          let result;
          const requestHandler=logged(task.scenario.logName,async()=>{
            result=await task.scenario.run(task.target);
            return new Response(null,{status:result?.ok===false?500:200});
          });
          const response=await requestHandler(new Request(`https://benchmark.invalid${task.scenario.path}`),{waitUntil:promise=>{void promise.catch(()=>null);}});
          if(response.status>=500) throw new Error(result?.error||`logged benchmark request returned HTTP ${response.status}`);
          if(result?.ok===false) throw new Error(result.error||'scenario returned an unsuccessful result');
          samples[task.scenario.name].push(performance.now()-at);
        } catch(error) {
          failures[task.scenario.name]++;
          console.error(JSON.stringify({phase,scenario:task.scenario.name,workspace:task.target.orgId,error:String(error?.message||error).slice(0,240)}));
        }
      }
    }));
    return {samples,failures};
  }
  function summarize(samples,failures) {
    return scenarios.map(s=>({scenario:s.name,requests:samples[s.name].length+failures[s.name],failures:failures[s.name],...sortedStats(samples[s.name])}));
  }

  const warmupTasks=buildTasks(1);
  const warmupStarted=performance.now();
  const warmup=await executeTasks(warmupTasks,settings.concurrency,'warmup');
  const warmupElapsed=performance.now()-warmupStarted;
  const warmupCompletedAt=performance.now();
  const warmupFailures=Object.values(warmup.failures).reduce((a,b)=>a+b,0);

  connectWait.splice(0);
  connectionLease.splice(0);
  querySamples.clear();
  transactionSamples.setup.splice(0);
  transactionSamples.control.splice(0);
  telemetryWrites.splice(0);
  for(const values of Object.values(transactionStageSamples))values.splice(0);
  for(const fields of Object.values(requestLifecycleSamples))for(const values of Object.values(fields))values.splice(0);
  for(const values of Object.values(chatPollStageSamples))values.splice(0);
  chatPollCache.hit=0;chatPollCache.shared=0;chatPollCache.miss=0;
  entitlementCache.hit=0;entitlementCache.miss=0;entitlementCache.error=0;
  entitlementCache.miss_cached=0;entitlementCache.miss_not_cached=0;entitlementCache.expired=0;
  entitlementCache.invalidate_workspace=0;entitlementCache.invalidate_all=0;
  entitlementCache.read_ms.splice(0);entitlementCache.hit_age_ms.splice(0);entitlementCache.expired_age_ms.splice(0);
  transactionOutcomes.success=0; transactionOutcomes.error=0;
  maxSamples.total=0; maxSamples.waiting=0;
  const measuredTasks=buildTasks(settings.rounds);
  const measuredRounds=[];
  const measuredResults=[];
  const sampler=setInterval(()=>{
    maxSamples.total=Math.max(maxSamples.total,pool.totalCount);
    maxSamples.waiting=Math.max(maxSamples.waiting,pool.waitingCount);
  },5);
  // Low-frequency DB-wide wait sampling is diagnostic only and never blocks workload tasks.
  const waitSampler=setInterval(()=>{void sampleDatabaseWaits();},databaseWaitSampleIntervalMs);
  const startAt=Number(process.env.STAGING_BENCH_START_AT_MS||0);
  if(startAt>Date.now()) await new Promise(resolve=>setTimeout(resolve,startAt-Date.now()));
  const started=performance.now();
  const warmupToMeasurementMs=Math.max(0,started-warmupCompletedAt);
  try {
    for(let index=0;index<settings.rounds;index++) {
      const roundTasks=measuredTasks.slice(index*targets.length*4,(index+1)*targets.length*4);
      const roundStarted=performance.now();
      const result=await executeTasks(roundTasks,settings.concurrency,'measurement');
      measuredResults.push(result);
      const elapsed=performance.now()-roundStarted;
      measuredRounds.push({
        round:index+1,
        elapsed_ms:round(elapsed),
        requests_per_second:round(roundTasks.length/Math.max(elapsed,1)*1000),
        scenarios:summarize(result.samples,result.failures)
      });
    }
  } finally { clearInterval(sampler); clearInterval(waitSampler); }
  const elapsed=performance.now()-started;
  const aggregateSamples=Object.fromEntries(scenarios.map(s=>[s.name,measuredResults.flatMap(r=>r.samples[s.name])]));
  const aggregateFailures=Object.fromEntries(scenarios.map(s=>[s.name,measuredResults.reduce((sum,r)=>sum+r.failures[s.name],0)]));
  const totalRequests=measuredTasks.length;
  const totalFailures=Object.values(aggregateFailures).reduce((a,b)=>a+b,0);
  const aggregateScenarios=summarize(aggregateSamples,aggregateFailures);
  const queryDiagnostics=[...querySamples.entries()].map(([fingerprint,entry])=>{
    const values=entry.durations.sort((a,b)=>a-b);
    return{fingerprint,sql_template:entry.sql_template,calls:values.length,errors:entry.errors,
      total_ms:round(values.reduce((sum,value)=>sum+value,0)),
      p50_ms:round(percentile(values,.5)),p95_ms:round(percentile(values,.95)),max_ms:round(values.at(-1))};
  }).sort((a,b)=>b.total_ms-a.total_ms).slice(0,12);
  console.log(JSON.stringify({
    runner:{name:process.env.RUNNER_NAME||null,os:process.env.RUNNER_OS||process.platform,arch:process.env.RUNNER_ARCH||process.arch,node:process.version,job:process.env.GITHUB_JOB||null,run_id:process.env.GITHUB_RUN_ID||null,run_attempt:process.env.GITHUB_RUN_ATTEMPT||null},
    target:{host:target.host,database:target.dbName},
    workload:'mixed visitor polls and agent inbox refreshes; visitor polls update last_visitor_seen_at at most once per 15 seconds',
    profile,benchmark_instance:benchInstance,distinct_fixture_slot:fixtureSlot,fixture_rotation:runRotation,workspaces:targets.length,concurrency:settings.concurrency,
    entitlement_cache_ttl_ms:Number(process.env.ENT_CACHE_MS??0),
    warmup:{requests:warmupTasks.length,elapsed_ms:round(warmupElapsed),failures:warmupFailures,completed_to_measurement_ms:round(warmupToMeasurementMs)},
    measured:{rounds:settings.rounds,requests:totalRequests,elapsed_ms:round(elapsed),requests_per_second:round(totalRequests/Math.max(elapsed,1)*1000),failures:totalFailures},
    pool:{max:pool.options.max,max_total_sampled:maxSamples.total,max_waiting_sampled:maxSamples.waiting,connection_acquire_ms:sortedStats(connectWait),connection_lease_ms:sortedStats(connectionLease)},
    database_waits:{sampling_interval_ms:databaseWaitSampleIntervalMs,samples:databaseWaitSampleCount,sampling_errors:databaseWaitSampleErrors,aggregated_session_observations:[...databaseWaitSamples.entries()].map(([key,session_observations])=>{const [wait_event_type,wait_event,state]=key.split('|');return{wait_event_type,wait_event,state,session_observations};}).sort((a,b)=>b.session_observations-a.session_observations)},
    scenarios:aggregateScenarios,
    rounds:measuredRounds,
    transaction_round_trips:{setup:sortedStats(transactionSamples.setup),control:sortedStats(transactionSamples.control)},
    transaction_stages:{sample_rate:Number(process.env.PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE??0.03),outcomes:transactionOutcomes,...Object.fromEntries(transactionStageFields.map(field=>[field,sortedStats(transactionStageSamples[field])]))},
    request_lifecycle:{sample_rate:Number(process.env.PERFORMANCE_REQUEST_LIFECYCLE_SAMPLE_RATE??0),scenarios:Object.fromEntries(Object.entries(requestLifecycleSamples).map(([name,fields])=>[name,Object.fromEntries(Object.entries(fields).map(([field,values])=>[field,sortedStats(values)]))]))},
    chat_poll_stages:{sample_rate:Number(process.env.PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE??0),cache:chatPollCache,stages:Object.fromEntries(Object.entries(chatPollStageSamples).map(([field,values])=>[field,sortedStats(values)]))},
    entitlement_cache:{sample_rate:Number(process.env.PERFORMANCE_ENTITLEMENT_CACHE_SAMPLE_RATE??0),ttl_ms:Number(process.env.ENT_CACHE_MS??0),lookups:{hit:entitlementCache.hit,miss:entitlementCache.miss,error:entitlementCache.error,miss_cached:entitlementCache.miss_cached,miss_not_cached:entitlementCache.miss_not_cached,expired:entitlementCache.expired},invalidations:{workspace:entitlementCache.invalidate_workspace,all:entitlementCache.invalidate_all},hit_age_ms:sortedStats(entitlementCache.hit_age_ms),expired_age_ms:sortedStats(entitlementCache.expired_age_ms),database_read_ms:sortedStats(entitlementCache.read_ms)},
    performance_sql_telemetry:{sample_rate:Number(process.env.PERFORMANCE_SQL_SAMPLE_RATE??0.03),writes:telemetryWrites.length,...sortedStats(telemetryWrites)},
    top_query_fingerprints:queryDiagnostics
  },null,2));
  if(warmupFailures||totalFailures)process.exitCode=1;
} finally { await pool.end(); }
