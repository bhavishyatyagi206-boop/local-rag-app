# B ai · Local RAG

B ai is a conversational assistant for general questions, code, and searchable documents. It runs on FastAPI and SQLite. You can use Ollama locally, configure an OpenAI-compatible endpoint, or search your files offline without a model.

## Choose how to answer

| Mode | What happens |
| --- | --- |
| **Chat** | Ask a model anything without uploading or searching files. Try “Show me binary search in C++”, then “Trace it with five numbers”. |
| **Auto** | Search your workspace or selected file for helpful passages. The model can answer general questions even without a match. |
| **Documents** | Search your files and ask the model to stick to the evidence. No match returns a message instead of a general answer. |

Use **+** to attach files, **Enter** to send and **Shift+Enter** for a new line. Open a numbered citation to check the source passage. Use **New chat** to start fresh. You can search, rename, reopen and delete conversations in the sidebar.

Chats are saved in the local database. Up to eight recent messages (1,800 characters each) accompany the next model request within the same conversation, mode and file selection. Changing scope starts fresh context. A configured remote provider receives the question, recent context and any relevant passages. Keep the default local endpoint for private work. A language model can make mistakes, so verify important answers against the source.

---

## Architecture Overview

- **Core Engine (`ragcore.py`)**:
  - Ingestion & extraction: `.txt`, `.docx`, `.xlsx`, `.pdf` (via PyMuPDF).
  - Robust exception handling for corrupt files, encrypted PDFs, and scanned PDFs lacking a text layer (`IngestError`).
  - Sliding-window text chunking with exact page number preservation.
  - Okapi BM25 lexical search with content-token filtering.
  - Dense vector similarity and Reciprocal Rank Fusion (`RRF`).
  - Strict model tracking per chunk to prevent mixing embeddings from different models.
- **Persistence (`app/database.py`)**:
  - SQLite storage with foreign keys, indexing, and WAL mode.
  - Tables: `knowledge_bases`, `documents`, `chunks`, `conversations`, `messages`.
  - Filename sanitization against path traversal; SHA-256 deduplication.
  - Transactional status commit: documents transition to `indexed` only after chunks are committed.
- **API (`app/main.py`)**:
  - FastAPI endpoints for KB management, multi-file uploads, document management, chat, and citation inspection.
  - Cross-KB isolation and boundary enforcement.
- **LLM Integrations (`app/llm.py`)**:
  - `extractive`: Grounded direct extraction from top retrieved chunks (100% offline, zero external dependency).
  - `ollama`: Local LLMs (e.g. `llama3.2`) with retries and clean 502/503 HTTP status mappings on connection errors.
  - `openai_compatible`: Local vLLM, LM Studio, or OpenAI endpoints.
- **Web UI (`app/static/index.html`)**:
  - Plain modern HTML5/CSS/JavaScript (no build step or Node.js required).
  - Multi-file drag-and-drop upload, real-time status badges, chunk counts.
  - Interactive chat with clickable citations opening a dialog with source excerpt and metadata.
  - Collapsible retrieval debug panel displaying BM25/RRF scores and latency breakdown.
  - Light and Dark theme toggle.

---

## Quickstart & Setup

### 1. macOS & Linux

```bash
# Navigate to the project directory
cd local-rag-app

# Create virtual environment
python3 -m venv .venv

# Activate virtual environment
source .venv/bin/activate

# Install pinned dependencies
pip install -r requirements.txt
```

### 2. Windows (PowerShell)

```powershell
cd local-rag-app
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

---

## Running the Application

### Start the Server

```bash
# Using the virtual environment python
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Open your browser at **`http://127.0.0.1:8000`** to access the Web UI.
Access interactive Swagger API documentation at **`http://127.0.0.1:8000/docs`**.

---

## Try a focused search

1. Choose **Extractive** for offline answers without an LLM. Upload two text files with different library hours.
2. Use the file picker in the question box to select one file. Ask “When does the library open?” and click the citation to check the source. Select **All files** to search the whole knowledge base again.
3. Try a Hindi or accented keyword from your document. Search keeps combining marks with their letters. It matches words in the original language and does not translate them.

The selector scopes retrieval for each question. Auto can respond from general knowledge when nothing matches. These replies have no document citations. Use extractive mode if you only want text from your files.

Keyword search is the default. For hybrid search, set `EMBEDDING_PROVIDER=ollama`, `EMBEDDING_MODEL=nomic-embed-text` and `EMBEDDING_BASE_URL=http://localhost:11434` in your local `.env`, then restart the server with that model available. Selected passages and the query go to the configured embedding endpoint. The first query may take longer while passages are embedded. The app caches vectors in memory and falls back to BM25 on embedding errors. Answer generation uses a separate provider.

**Upgrading an existing library** — Reprocess previously uploaded long documents with the Reprocess button under Documents to rebuild passages that may have skipped text after an early paragraph break.

## Running the Tests

To run the complete test suite (covering extraction, PDF edge cases, persistence, hybrid retrieval, and API endpoints):

```bash
.venv/bin/python run_tests.py
```

Or using pytest directly:

```bash
.venv/bin/pytest -v tests/
```

---

## Running the Retrieval Evaluation Benchmark

Run from the repository root with the bundled sample documents and 22 questions.

```bash
.venv/bin/python -m eval.run
```

### Local hash collision regression

On baseline `d10aedc`, question 20 about the 1998 World Cup cited the Mars PDF on page 2.
Different words can map to the same vector bucket. The 64-dimensional hashing provider
now reranks only passages with a positive BM25 score. Ollama can still retrieve synonyms
without shared words.

| Same sample questions | Correct abstentions | Correct document and page at rank 1 |
| --- | --- | --- |
| BM25 before and after | 6/6 | 16/16 |
| Hash hybrid before | 5/6 | 16/16 |
| Hash hybrid after | 6/6 | 16/16 |

The harness labels the abstention rate “No-Answer Prec”.
These are development cases using local extractive answers and simulated embeddings.
No model weights were trained or live inference tested. Run
`python -m pytest -q tests/test_hybrid.py` to replay the failure and a separate
synthetic collision with a restricted document selection.

### Verbatim page citations

Upload `sample_docs/sample.txt`, select Documents and ask “When does scheduled
cluster maintenance occur?” Compare the citation with page 1. The preview keeps
the original text around the match, including punctuation. The benchmark checks
the entire nonblank quote on the cited page. Previously a matching 60-character
prefix could hide an incorrect ending.

On the same 22 questions, full quote matches rose from 10/18 on `c71e315` to
18/18 for both BM25 and the simulated hash hybrid. All eight misses involved
added ellipses. First-ranked pages stayed at 16/16 and abstentions at 6/6.
An exact quote can still be irrelevant or incomplete. These checks measure
source fidelity, not whether a generated answer is correct.

Run `python -m eval.run` and `python -m pytest -q tests/test_citation_spans.py`.
The latter includes a separate synthetic two-page check.

---

## Ollama Setup (Optional for Generative Mode)

The default chat provider is **Ollama**. Without a running model, matching files can still return direct quotes. Choose **Extractive** in Model settings for offline file search. To set up local chat:

1. Install Ollama:
   - **macOS / Linux**: Download from [ollama.com](https://ollama.com) or run `brew install ollama` (macOS).
2. Start the Ollama server:
   ```bash
   ollama serve
   ```
3. Pull the desired model:
   ```bash
   ollama pull llama3.2
   ```
4. (Optional) Pull embedding model for vector search:
   ```bash
   ollama pull nomic-embed-text
   ```
5. Set environment variables in `.env` (or pass to terminal):
   ```bash
   export LLM_PROVIDER=ollama
   export LLM_MODEL=llama3.2
   export LLM_BASE_URL=http://localhost:11434
   ```

---

## Configuration (`.env`)

Refer to `.env.example` for all configurable environment variables:

| Variable | Default | Description |
|---|---|---|
| `LLM_PROVIDER` | `ollama` | Provider: `extractive`, `ollama`, or `openai_compatible` |
| `LLM_MODEL` | `llama3.2` | Model identifier |
| `LLM_BASE_URL` | `http://localhost:11434` | Endpoint for Ollama or OpenAI-compatible server |
| `LLM_API_KEY` | *(empty)* | Optional API key for OpenAI-compatible endpoints |
| `EMBEDDING_PROVIDER` | `none` | Dense embedding provider (`none` or `ollama`) |
| `EMBEDDING_MODEL` | `nomic-embed-text` | Ollama embedding model name |
| `MAX_UPLOAD_SIZE_MB` | `25` | Maximum upload size allowed per file |
| `CORS_ORIGINS` | `*` | Allowed CORS origins for external API clients |
| `DATABASE_PATH` | `data/rag.db` | SQLite database file location |
| `UPLOADS_DIR` | `data/uploads` | Directory for uploaded source files |

---

## Implementation Status

### Fully Implemented and Verified
- [x] Multi-format document parser (.txt, .docx, .xlsx, .pdf)
- [x] PyMuPDF-based PDF extraction with exact page-level mapping
- [x] Corrupt, encrypted, and scanned PDF error detection (`IngestError`)
- [x] Sliding-window text chunking preserving page numbers and token counts
- [x] SQLite schema with WAL mode, indexing, and cascade delete
- [x] Path-traversal sanitization and SHA-256 deduplication
- [x] Transactional status indexing (`status = 'indexed'` only after chunk commit)
- [x] Full REST API (FastAPI) covering KBs, documents, search, chat, and chunk viewer
- [x] Cross-KB isolation and boundary enforcement
- [x] Extractive QA mode (100% offline, grounded answers, no hallucinations)
- [x] External LLM client with retries, timeouts, and clean 502/503 errors
- [x] Hybrid BM25 + Dense vector retrieval with Reciprocal Rank Fusion (RRF)
- [x] Dynamic model tracking per chunk with automatic re-indexing upon model change
- [x] Responsive Web UI with drag-and-drop upload, chat, citation dialog, retrieval debug panel, theme toggle
- [x] Benchmark evaluation harness with 22 questions reporting Recall@k, MRR, citation validity

### Not Implemented / Out of Scope
- [ ] Optical Character Recognition (OCR) for image-only scanned PDFs (requires external Tesseract/OCR engine).
- [ ] Cloud object storage drivers (e.g. S3/GCS); uploads are safely stored in local `./data/uploads`.
- [ ] Audio/video transcription (Whisper).
