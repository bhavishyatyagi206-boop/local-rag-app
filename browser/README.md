# B ai in the browser

This is the standalone edition of B ai. The FastAPI app and its server-side settings live one level up. The two apps have separate chat histories and document stores.

## Run locally

From the repository root, run the following commands with Node.js 22+ and Python 3.

```sh
cd browser
node test.cjs
node build.cjs
node replies.cjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8080). The bundled index.html is also ready to serve without rebuilding. Use localhost or HTTPS so browser storage and workers are available.

## Demo

- Ask “What is the capital of India?” or “भारत की राजधानी क्या है?” Chat answers supported capital questions for 20 countries offline. The original question previously required model startup. Now the routing test verifies zero model calls. In Chat, a pending local answer can appear above the composer while a slower request finishes. History still follows submission order.

- Ask “API क्या है?” or “Explain binary search” in Chat. A narrow lookup returns labelled bilingual study notes for 12 concepts. Arithmetic uses a separate parser.
- Switch to Documents and ask “What does BFS use?” Open the citation for Algorithms.txt page 2. The worker uses Pyodide to run the bundled snapshot of ragcore.py with BM25. Local keyword search is available if the worker fails.
- Ask “What is the capital of Italy?” and immediately send “What country is that city in?” and “15% of 240”. Watch the waiting count and check the order of the replies. Chat automatically fetches Qwen2.5 from Hugging Face on first use if needed (491 MB by default, 1.12 GB for a previously selected large model). Auto can include matching document excerpts.
- One model processes questions in submission order. Each queued item keeps its original conversation, mode and selected source. This avoids overlapping generations and lets follow-ups use the previous answer. A slow question delays later ones. The queue lives in memory, so keep the tab open until it drains.
- The simulated regression in replies.cjs completed 20 of 20 queued turns with one model startup, a cache error on turn six and a separate chat. It checks ordering and isolation, not answer quality or latency.

- Open Details under a reply for timing. Compare the same question on the same device after startup. Keep lookup time separate from first-token and total generation times.

## Design and limits

Edit template.html, studio.css, bloom.svg, brain.js, instant.js and local.js, then rerun the build and commit the regenerated index.html. The browser snapshot of ragcore.py is independent of the root module. The worker indexes locally. PDF.js and zip.js support extraction, and Wllama runs inference on the CPU. Third-party runtime assets are included for local serving. Pyodide 0.27.7 is distributed under [MPL 2.0](https://www.mozilla.org/MPL/2.0/) with [source here](https://github.com/pyodide/pyodide/tree/0.27.7).

Quick can process a short draft locally after a typing pause in a new chat. The model reuses matching prompt tokens. Drafts are not uploaded. Model saving happens in the background and can fail if browser storage is limited. Keep the tab open in session-only mode. Generation speed depends on hardware. The tests simulate model calls and check routing, context, token budgets and draft reuse. They do not measure live AI performance.

This browser edition stores chats and extracted documents locally in the current browser profile. Use synthetic notes on shared devices. No account secrets, personal chats or uploaded documents are needed to run the sample.

## Local English definitions

Try “What is a compiler?” and “What is an ecosystem?” in Chat. Short English definition questions use a compressed WordNet 3.1 noun index (117,328 keys, 2.76 MB). The browser requests one fixed asset, caches it when storage permits and matches the full topic locally. A technical meaning can be shown first. The reference is dated, ambiguous words have multiple senses, and short acronyms and some topics are excluded. The key count is not a count of correct answers.

Open-ended tasks and follow-ups still use Qwen. A saved model can start during a typing pause. No remote weights are requested for a draft. Auto checks selected files first. Documents never uses WordNet.

Run `node replies.cjs` to test with the real pack and a simulated generator. On six development questions and six separate holdout prompts, the previous version dd44ef6 routed 12/12 to generation. This version served 12/12 from the pack with expected keywords and zero generation calls. The script prints local file parsing and lookup times. Browser network and live inference latency are separate measurements.

### Rebuild the data

The repository includes the compressed index and its full WordNet license. To regenerate it in the browser directory with Node 22+ and npm, run

```sh
npm pack wordnet-db@3.1.14 --ignore-scripts
tar -xzf wordnet-db-3.1.14.tgz
node pack-wordnet.cjs package/dict > wordnet-31.bin
node replies.cjs
```

Source [Princeton WordNet 3.1](https://wordnet.princeton.edu/). The pack contains noun glosses and up to three sense IDs per term. It is a retrieval index. No model weights were trained.

```
This software and database is being provided to you, the LICENSEE, by
Princeton University under the following license.  By obtaining, using
and/or copying this software and database, you agree that you have
read, understood, and will comply with these terms and conditions.:

Permission to use, copy, modify and distribute this software and
database and its documentation for any purpose and without fee or
royalty is hereby granted, provided that you agree to comply with
the following copyright notice and statements, including the disclaimer,
and that the same appear on ALL copies of the software, database and
documentation, including modifications that you make for internal
use or for distribution.

WordNet 3.1 Copyright 2011 by Princeton University.  All rights reserved.

THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON
UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES, EXPRESS OR
IMPLIED.  BY WAY OF EXAMPLE, BUT NOT LIMITATION, PRINCETON
UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES OF MERCHANT-
ABILITY OR FITNESS FOR ANY PARTICULAR PURPOSE OR THAT THE USE
OF THE LICENSED SOFTWARE, DATABASE OR DOCUMENTATION WILL NOT
INFRINGE ANY THIRD PARTY PATENTS, COPYRIGHTS, TRADEMARKS OR
OTHER RIGHTS.

The name of Princeton University or Princeton may not be used in
advertising or publicity pertaining to distribution of the software
and/or database.  Title to copyright in this software, database and
any associated documentation shall at all times remain with
Princeton University and LICENSEE agrees to preserve same.
```
