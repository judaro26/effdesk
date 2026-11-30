// netlify/functions/account-deletion.mjs
// Owner-only request/status/cancellation endpoint for workspace deletion.
import { logged, captureConsole } from '../../src/log.js';
captureConsole();
import { context } from '../../src/context.js';
import { sameOrigin } from '../../src/guard.js';
import { getWorkspaceDeletion, requestWorkspaceDeletion, cancelWorkspaceDeletion } from '../../src/account-deletion.js';

async function handler(req) {
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  const json=(status,value)=>new Response(JSON.stringify(value),{status,headers});
  if (!['GET','POST','DELETE'].includes(req.method)) return json(405,{error:'Method not allowed.'});
  if (req.method !== 'GET' && !sameOrigin(req)) return json(403,{error:'Bad request origin.'});
  const {pool,auth}=context();
  const session=await auth.api.getSession({headers:req.headers}).catch(()=>null);
  if (!session?.user) return json(401,{error:'Sign in first.'});
  if (!session.user.emailVerified) return json(403,{error:'Verify your email address first.'});
  let body={},orgId='';
  if(req.method==='GET') orgId=String(new URL(req.url).searchParams.get('orgId')||'');
  else {
    try { body=await req.json(); } catch { return json(400,{error:'Send a valid JSON request.'}); }
    orgId=String(body.orgId||'');
  }
  if(!orgId||orgId.length>100) return json(400,{error:'A valid workspace is required.'});
  const args={orgId,actorId:session.user.id,actorEmail:session.user.email};
  const result=req.method==='GET'
    ? await getWorkspaceDeletion(pool,args)
    : req.method==='POST'
      ? await requestWorkspaceDeletion(pool,{...args,confirmSlug:body.confirmSlug})
      : await cancelWorkspaceDeletion(pool,args);
  return json(result.ok?200:(result.status||400),result);
}
export default logged('account-deletion',handler);
export const config={path:'/api/account-deletion'};
