# CiteScholora

**Think. Research. Discover.**

CiteScholora is an academic research workspace for organizing papers, reading and annotating PDFs, finding related research, and preparing citation-aware reports. It runs in a browser and in a Windows desktop shell.

## Copyright and use

Copyright © 2026 Maneesha Yapa. All Rights Reserved.

This repository is public for portfolio and code-review purposes only. No open-source license is granted. No permission is granted to copy, modify, redistribute, or commercially reuse this source code without the copyright owner's written permission.

## Screenshots

Screenshots are not included yet. Add reviewed images under `docs/screenshots/` and link them here before publishing screenshots of the app.

## Features

- Organize papers in a searchable library with collections, favourites, reading status, filters, sorting, and list/grid views.
- Upload PDFs, attach a PDF to an online paper record, read pages, change zoom, and save reading progress.
- Highlight selectable PDF text and keep page notes.
- Search Crossref by title, author, topic, or DOI and save citation metadata.
- Find related papers, compare saved papers, and inspect candidate research gaps and ideas.
- Use ResearchLens AI to analyze up to six PDFs, view a literature matrix, link evidence to PDF pages, search Crossref for leads, and export a cited report.
- Draft and edit research proposals and export a Word document.
- Format references as APA 7, MLA 9, Chicago, IEEE, or BibTeX; copy or export text, Word documents, and Word bibliography XML.
- Ask questions about selected PDFs. The app extracts searchable text and can run English OCR locally on scanned pages. Answers can link back to PDF pages.
- Export and restore a ZIP backup of IndexedDB library data from Settings.

## Architecture and data

| Area                                                                              | Implementation                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| UI                                                                                | React 19, TypeScript 6, Vite 7, Tailwind CSS 4                                                                     |
| PDF reading                                                                       | PDF.js                                                                                                             |
| Scanned page text                                                                 | Tesseract.js with the English language data                                                                        |
| Library records, PDF bytes, OCR, annotations, conversations, and reading activity | IndexedDB                                                                                                          |
| Preferences, proposal draft, and ResearchLens workspace                           | `localStorage`                                                                                                     |
| Online paper metadata and recommendations                                         | Crossref API                                                                                                       |
| Research requests                                                                 | Local Node.js research service on `127.0.0.1:4317`; Vite exposes it at `/_research` during development and preview |
| Desktop shell                                                                     | Tauri 2, using the same built frontend                                                                             |
| Generated answers                                                                 | Optional local model or OpenAI Responses API                                                                       |

**SQLite is not the active storage implementation.** `docs/schema.sql`, `docs/database.md`, and `src/services/database/migrations.ts` describe a possible future SQLite adapter. The running app currently uses IndexedDB for library data and `localStorage` for preferences and workspace state.

Browser and desktop app data are kept in their respective browser/WebView storage areas. They are not automatically synchronized.

## Prerequisites

- Node.js **22.13 or newer in the 22.x line**, or **Node.js 24 or newer**. These ranges match `package.json` and the locked PDF.js dependency.
- npm (included with Node.js).
- For Windows desktop development/builds: Rust stable with the MSVC target, Microsoft C++ Build Tools with the **Desktop development with C++** workload, and Microsoft Edge WebView2 Runtime. See the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows).
- Optional local model inference: Python, PyTorch, Transformers, `gguf`, `accelerate`, and the model/tokenizer files described below.
- Optional OpenAI answers: an OpenAI API key configured locally. Crossref search and local passage search do not need an OpenAI key.

## Install and run

```bash
npm ci
npm run dev
```

Open the Vite URL printed by the command (normally `http://localhost:5173`). The research service is provided by Vite during development and preview.

## Development commands

```bash
npm run dev
npm run typecheck
node --test tests/research.test.mjs
npm run build
npm run preview
npm run research:api
npm run format
```

`npm run build` runs the TypeScript check and creates the production frontend in `dist/`. The repository does not currently define an `npm test` script; run the Node test file directly as shown above.

To serve a static production build with the research API, run `npm run research:api` separately and serve `dist/` from an allowed origin. The local API accepts the app's configured development/desktop origins.

## Optional AI setup

### OpenAI

Create an ignored `.env.research` file in the project root, or set the variables in the process environment. Use your own key locally; do not commit the file.

```dotenv
OPENAI_API_KEY=your_openai_api_key_here
# Optional; defaults to the model in server/openai-research.json.
CITESCHOLORA_OPENAI_MODEL=your_available_model_name
```

Restart the research service after changing these values. The key is read by the Node service or Tauri Rust side and is not intended to be bundled into the frontend. When OpenAI is used, the question and selected PDF excerpts are sent to OpenAI. Proposal text submitted for AI editing/estimation is also sent to the configured provider.

### Local model

Local model inference is optional. Place the Liquid AI model file at `.cache/local-ai/lfm.gguf`, and the matching tokenizer files (including `tokenizer.json` and `chat_template.jinja`) in `.cache/local-ai/tokenizer`. The Python runtime packages must be available under `.cache/local-ai/python`; the local service also requires the `python` command on `PATH`.

For example, install the Python packages into the expected local directory with:

```powershell
python -m pip install --target .cache/local-ai/python torch transformers gguf accelerate
```

- [Liquid AI GGUF model](https://huggingface.co/LiquidAI/LFM2.5-230M-GGUF/blob/main/LFM2.5-230M-Q4_K_M.gguf)
- [Matching tokenizer files](https://huggingface.co/LiquidAI/LFM2.5-230M/tree/main)

The service runs with Hugging Face offline mode enabled and expects the files to be present locally. Model and Python dependencies are not included in Git or the desktop executable.

## Windows desktop

With the Windows prerequisites installed:

```powershell
npm ci
npm run desktop:dev
npm run desktop:build
```

The development command starts Vite on port `1420` and opens the Tauri window. The release executable is `src-tauri/target/release/citescholora.exe`. Installer bundling is currently disabled in `src-tauri/tauri.conf.json`, so `desktop:build` does not produce an MSI/installer. The release app embeds `dist/`; its optional research service needs Node.js on `PATH`. WebView2 is required at runtime.

## Current limitations

- SQLite is documented as a future adapter; IndexedDB is the active library store.
- OCR currently supports English scans only. OCR and local model inference can take time and depend on local runtime/model files.
- Citation formatting is deterministic and uses the metadata saved for each paper. Verify references against the required style guide and source publication.
- Crossref supplies paper metadata and recommendations, not guaranteed full-text access. Obtain and attach PDFs separately when needed.
- ZIP backups are not encrypted. Store them somewhere private. Backup/restore has not yet been verified through a full end-to-end round trip; backups cover IndexedDB library data, not `localStorage` settings or workspace drafts.
- Generated DOCX and Word bibliography XML have not been verified against every Microsoft Word version.
- OpenAI requires a valid key, model access, and network access. It is optional; the live OpenAI path is not exercised by the default test suite.
- Tauri installer bundling is disabled; Windows build currently produces the executable only.

## Project layout

```text
src/                 React app, pages, components, services, and styles
server/              Node research service and optional local-model runner
src-tauri/           Tauri 2 Rust shell and Windows configuration
tests/               Node tests for research evidence and service behavior
docs/                Design notes and future SQLite schema documentation
```
