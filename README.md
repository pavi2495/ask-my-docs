# Ask My Docs

Ask questions about your own documents and get answers grounded only in them,
streamed word by word. A retrieval-augmented generation (RAG) app built with
NestJS and React.

> **Status: early work in progress.** The full flow works end to end (add a
> document, ask, get a streamed answer), but retrieval still uses placeholder
> embeddings and an in-memory store. Real embeddings, Postgres + pgvector,
> citations and an evaluation suite are next; see the [roadmap](#roadmap).

## How it works

1. **Ingest:** a document is split into paragraphs, each paragraph is turned
   into a vector (an *embedding*), and the vectors are stored.
2. **Retrieve:** a question is embedded the same way, and the 5 most similar
   paragraphs are found by cosine similarity.
3. **Generate:** the paragraphs are sent to the LLM with the question and an
   instruction to answer only from them. The answer streams back to the browser
   over Server-Sent Events.

When nothing relevant is found, the app answers *"I don't have enough
information in the documents to answer that."* without calling the LLM.

## Architecture

The backend follows a **hexagonal (ports and adapters)** design. The core logic
depends only on interfaces; everything external plugs in behind them.

```mermaid
flowchart LR
  UI["React page<br/>(web/)"] -- "POST /chat/ingest<br/>GET /chat/stream (SSE)" --> HTTP["ChatController"]
  HTTP --> UC["Use cases<br/>IngestDocument · AskQuestion"]
  UC --> P1(["EmbeddingPort"])
  UC --> P2(["VectorStorePort"])
  UC --> P3(["LlmPort"])
  P1 -.-> A1["Fake embeddings<br/>(Week 2: real model)"]
  P2 -.-> A2["In-memory store<br/>(Week 2: pgvector)"]
  P3 -.-> A3["Mock LLM / Claude"]
```

```
src/modules/rag/
├── domain/           # Chunk types, paragraph chunking (pure functions)
├── application/
│   ├── ports/        # LlmPort, EmbeddingPort, VectorStorePort + injection tokens
│   └── use-cases/    # IngestDocumentUseCase, AskQuestionUseCase
├── infrastructure/
│   ├── adapters/     # Claude, mock LLM, fake embeddings, in-memory vector store
│   └── http/         # ChatController (REST + SSE), request validation
└── rag.module.ts     # Composition root: binds each port to an adapter
```

Rules the code keeps:

- `domain/` and `application/` never import from `infrastructure/`, a vendor
  SDK, or NestJS. The use cases are plain TypeScript classes.
- Every port has a test-friendly adapter, so tests run with no network and no
  API key.
- `rag.module.ts` is the only place that decides which adapter backs each port.

## Key decisions

- **Ports and adapters.** Swapping the in-memory store for pgvector, or the
  mock LLM for Claude, touches one adapter and one line of wiring. The core
  logic and its tests stay unchanged.
- **Server-Sent Events for streaming.** Answers flow one way, server to
  browser, so SSE fits better than WebSockets: it is plain HTTP and the browser
  has a built-in client (`EventSource`). The stream sends `token` events, then
  `done`, or `failed` if answering breaks partway.
- **No LLM call when retrieval finds nothing.** The fallback answer comes from
  the code, not the model, so it is cheaper and cannot be made up.
- **Mock LLM by default.** The app runs out of the box with no API key; set
  `LLM_PROVIDER=claude` to use a real model.

## Getting started

Requires **Node.js 22.12+** (or 20.19+).

```bash
git clone https://github.com/pavi2495/ask-my-docs.git
cd ask-my-docs

# Backend: API on http://localhost:3000, with the mock LLM
npm install
cp .env.example .env
npm run start:dev

# Frontend, in a second terminal: http://localhost:5173
cd web
npm install
npm run dev
```

Open http://localhost:5173, paste some text into **Add a document**, then ask
a question about it.

### Using Claude

Set these in `.env` (never commit that file) and restart the API:

```bash
LLM_PROVIDER=claude
ANTHROPIC_API_KEY=sk-ant-...
```

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `LLM_PROVIDER` | `mock` | `mock` or `claude`. Any other value stops the app at startup. |
| `ANTHROPIC_API_KEY` | none | Needed only with `LLM_PROVIDER=claude`. |
| `PORT` | `3000` | API port. |
| `API_URL` | `http://localhost:3000` | Frontend dev server only: where it forwards `/chat` requests. |

Variables set in your shell override `.env`.

## API

| Method | Path | Body / query | Response |
|---|---|---|---|
| `POST` | `/chat/ingest` | `{ "text": "...", "documentId": "optional" }` | `201 { "documentId", "chunkCount" }` |
| `GET` | `/chat/stream` | `?q=your question` | SSE: `token` `{ "text" }` events, then `done` (or `failed` `{ "message" }`) |

Invalid input (an empty question or empty text) gets a `400`.

```bash
curl -X POST localhost:3000/chat/ingest -H 'content-type: application/json' \
  -d '{"documentId":"handbook","text":"Refunds take 30 days.\n\nShipping takes a week."}'
curl -N 'localhost:3000/chat/stream?q=How%20long%20do%20refunds%20take%3F'
```

## Testing

```bash
npm test             # backend unit tests
npm run test:e2e     # backend end-to-end tests (real HTTP, mock LLM)
cd web && npm test   # frontend component tests
```

Tests use the mock and in-memory adapters and never call a real model.

## Tech stack

- **Backend:** NestJS 12, TypeScript, Zod validation, Anthropic SDK
- **Frontend:** React 19, TypeScript, Vite
- **Tests:** Vitest, Supertest, Testing Library
- **Planned:** Postgres + pgvector (Docker), Langfuse tracing

## Roadmap

- [x] Ports and adapters, ingest and ask use cases, SSE streaming endpoint
- [x] Mock and Claude LLM adapters
- [x] React chat page with streamed answers
- [ ] Real embeddings, Postgres + pgvector, better chunking, PDF upload
- [ ] Hybrid retrieval (keyword + vector)
- [ ] Citations in answers and in the UI
- [ ] Evaluation set and scoring that runs in CI
- [ ] Tracing, latency and cost per request, live demo

## Known limitations

- The placeholder embeddings match shared words, not meaning, so synonyms
  aren't found and common words like "the" can make unrelated text match.
- Documents live in memory and are lost when the API restarts.
- Documents are limited to about 100 kB of text per request.
