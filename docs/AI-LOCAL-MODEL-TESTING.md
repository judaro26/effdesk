# Local EffDesk Investigator model test

This is an opt-in developer experiment. It runs a model on the developer's own machine through a local Ollama service. It is not connected to the EffDesk application runtime.

## Safety boundaries

- The harness sends only the fixed synthetic ticket and conversation in `scripts/run-local-ai-investigator.js`.
- It calls only `http://127.0.0.1:11434/api/chat`; there is no configurable remote endpoint or network fallback.
- It does not connect to Neon, Netlify, EffDesk APIs, customer workspaces, or production.
- It does not read ticket data from the browser, database, files, or environment.
- Model output must be strict JSON and pass the existing evidence-reference validator. Unsupported evidence references reject the entire result.
- The output is advisory, requires human review, and has no action capability.
- This harness does not activate or change the production AI provider. Application inference remains disabled.

Ollama is a separate local application. Its model downloads require an internet connection when pulling a model, but the inference request made by this harness is sent to the local loopback service.

## Run locally

1. Install Ollama for your operating system from the official Ollama website and start the local service.
2. Choose a model that fits available system memory and download it, for example:

   ```sh
   ollama pull <model-name>
   ```

3. From the EffDesk repository, run:

   ```sh
   node scripts/run-local-ai-investigator.js <model-name>
   ```

   Replace `<model-name>` with the exact local model tag shown by `ollama list`.

The command prints the model name and the validated analysis of the synthetic ticket. A validation error is a useful result: it means the model did not return the required evidence-linked structure.

## Tests

The harness itself is covered by a mocked local-service test and does not require Ollama or download a model:

```sh
node scripts/test-local-ai-investigator.js
npm test
```

A successful local smoke test is not approval to enable inference in staging or production. Provider activation, deployment topology, data retention, access controls, quotas, monitoring, and human-review UX require separate design and explicit review.
