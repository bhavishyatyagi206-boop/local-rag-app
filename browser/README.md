# B ai in the browser

This is the standalone edition of B ai. The FastAPI app and its server-side settings live one level up. The two apps have separate chat histories and document stores.

## Run locally

From the repository root, run the following commands with Node.js 22+ and Python 3.

```sh
cd browser
node test.cjs
node build.cjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8080). The bundled index.html is also ready to serve without rebuilding. Use localhost or HTTPS so browser storage and workers are available.

## Demo

- Ask “API क्या है?” or “Explain binary search” in Chat. A narrow lookup returns labelled bilingual study notes for 12 concepts. Arithmetic uses a separate parser.
- Switch to Documents and ask “What does BFS use?” Open the citation for Algorithms.txt page 2. The worker uses Pyodide to run the bundled snapshot of ragcore.py with BM25. Local keyword search is available if the worker fails.
- Choose Enable AI chat for free-form generation. Quick uses Qwen2.5 0.5B (491 MB), and Higher quality uses 1.5B (1.12 GB). Weights are downloaded from Hugging Face or opened locally as GGUF files. They are excluded from Git. Auto can include matching document excerpts.
- Open Details under a reply for timing. Compare the same question on the same device after startup. Keep lookup time separate from first-token and total generation times.

## Design and limits

Edit template.html, studio.css, bloom.svg, brain.js, instant.js and local.js, then rerun the build and commit the regenerated index.html. The browser snapshot of ragcore.py is independent of the root module. The worker indexes locally. PDF.js and zip.js support extraction, and Wllama runs inference on the CPU. Third-party runtime assets are included for local serving. Pyodide 0.27.7 is distributed under [MPL 2.0](https://www.mozilla.org/MPL/2.0/) with [source here](https://github.com/pyodide/pyodide/tree/0.27.7).

Quick can process a short draft locally after a typing pause in a new chat. The model reuses matching prompt tokens. Drafts are not uploaded. Model saving happens in the background and can fail if browser storage is limited. Keep the tab open in session-only mode. Generation speed depends on hardware. The tests simulate model calls and check routing, context, token budgets and draft reuse. They do not measure live AI performance.

This browser edition stores chats and extracted documents locally in the current browser profile. Use synthetic notes on shared devices. No account secrets, personal chats or uploaded documents are needed to run the sample.
