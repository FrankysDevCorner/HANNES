# Deploying HANNES with isolated Script Nodes

## Files and browser requirements

Serve the complete user distribution over HTTP on loopback or HTTPS on a public host. Keep relative paths intact. Opening index.html directly from disk is unsupported. Use a current browser with ES modules, module workers, nested workers, WebAssembly and Web Crypto for reusable approvals. Without secure hashing the editor asks again for each invocation. Browsers must serve the actual .js files with a JavaScript MIME type. An HTML fallback page with HTTP 200 is a deployment error.

The graph worker at src/editor/evaluation/evaluation-worker.js can create a disposable worker at src/engine/script/script-heightmap-worker.js. Direct node exports also use that disposable worker. It imports vendor/quickjs/runtime.js. The bundle contains the WebAssembly bytes. No external CDN, separate .wasm URL or application/wasm response is required for this build. A fresh QuickJS context and memory are created for each invocation. No cross-origin isolation headers are needed for this single-threaded engine.

## Content Security Policy

The application document must permit its own module scripts and workers. For a restrictive existing document policy, allow the application origin in script-src and worker-src. Check script-src-elem when present. The graph worker must be allowed to import its own modules and create a nested worker. For a separately served worker, check the policy on the worker response itself. A policy on index.html alone does not establish worker restrictions.

The following is a tested worker-response example for these two JS entry points only.

    Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'none'

The QuickJS worker needs compilation of WebAssembly. The more general JavaScript permission unsafe-eval is unnecessary. Do not copy the worker example to the entire application. Document fetches, optional update checks, images, styles and other workers have different requirements. Check all enforced policies together because adding another header cannot loosen an existing restriction. A blocked compilation must stop Script Nodes, including after a prior successful call. There is no native JavaScript fallback. CSP does not isolate IndexedDB. Isolation relies on exposing only numeric data and approved code to the guest with no browser API bindings. Keep the consent check and only run trusted scripts.

## Local installation

Extract the ZIP first. Run start-hannes.bat on Windows or use the following command in the extracted folder.

    python3 -m http.server 8000 --bind 127.0.0.1

Open http://localhost:8000/ and keep the server running. The built-in Python server normally adds no restrictive CSP. Check browser policies and any reverse proxy if compilation fails. Preserve the origin and port for existing data. The deployment checks use disposable profiles.

## Cloudflare Workers Static Assets

Point the assets directory at the unpacked web root. Exclude developer material. Ensure the worker scripts and vendor module are not rewritten to the application shell. When using static response rules, an example _headers file for a root deployment is below. Adjust paths if deployed under a prefix. Where Worker code generates the responses, configure headers in that code. These examples are documentation only.

    /src/editor/evaluation/evaluation-worker.js
      Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'none'
    /src/engine/script/script-heightmap-worker.js
      Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'none'

The local Wrangler test used the unmodified distribution. The worker header example was tested separately on a loopback server. Inspect actual HTTP responses on a future approved preview, including its cache behavior. Keep the runtime and both workers on the same release revision.

## itch.io HTML5

Use the staged ZIP with index.html at the ZIP root. Keep the exact case of vendor/quickjs/runtime.js. The game runs in an embedded document whose origin differs from the project page. Inspect the inner document and both worker responses. Do not assume the outer page's CSP or a Cloudflare _headers file configures itch.io. A restrictive host policy can prevent WebAssembly or nested worker startup. Never fall back to executing user code with browser privileges. Test the visible inline launch and fullscreen on an authorized preview. Embedded browser storage may be partitioned or restricted. Do not expect local profiles to follow across hosts.

## Acceptance checks

1. Open a clean profile. Insert the built-in Gradient Script Node and connect the terrain output. Deny once. Verify the script does not run.
2. Approve the reviewed source. Check the horizontal ramp. Repeat with the same code. Verify a new approval after a source edit. Check the direct node ZIP export.
3. In the network panel check both worker scripts and the vendor module for the correct status, JavaScript MIME type and policy. With a restrictive worker policy blocking WebAssembly, verify a controlled failure. Restore the policy on the test host only.
4. Repeat for the intended host in a clean and an existing profile. Include background and foreground transitions, embedded launch and fullscreen. Record browser version and actual response headers.

References: [MDN worker policies](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers), [MDN script-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src), [Cloudflare static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/), [itch.io HTML5](https://itch.io/docs/creators/html5).
