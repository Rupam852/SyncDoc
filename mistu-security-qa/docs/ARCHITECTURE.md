# SyncDoc Architecture & AST Conflict Resolution

## 1. System Data Flow (Markdown / Block UI ↔ AST JSON ↔ Yjs CRDT ↔ MongoDB)

```mermaid
flowchart LR
    UI["React Block Editor UI\n(Granular Block Components)"] <-->|"Y.Doc Local Updates\n& Awareness"| YClient["Yjs Client Y.Doc\n(Y.Array + Y.Text)"]
    YClient <-->|"Socket.io Binary Deltas\n(yjs-update, block-lock)"| YServer["Node.js Yjs Room Manager\n(Socket.io + Presence + Locks)"]
    YServer -->|"Debounced Flush\n& DOMPurify Sanitize"| Sanitizer["DOMPurify + JSDOM\n(XSS Sanitization)"]
    Sanitizer -->|"Pre-Save AST Validation\n(Unique IDs, Depth, Order)"| Mongo["MongoDB Atlas\n(Mongoose SyncDocument)"]
    Mongo -->|"AST JSON"| Exporter["HTML & PDF Exporter\n(DOMPurify + PDFKit)"]
```

## 2. AST Node Schema & Conflict Resolution

Every SyncDoc document is stored as a hierarchical tree of typed AST nodes:

- `id`: Deterministic UUIDv4 per block.
- `type`: `heading | paragraph | code | list | blockquote | callout | divider`.
- `content`: Backed by `Y.Text` in Yjs so concurrent character edits inside the same block merge cleanly via CRDTs.
- `props`: `Y.Map` / Mixed object storing `level`, `language`, `listType`, `checked`, `tone`.
- `children`: `Y.Array<Y.Map>` enabling nested sub-blocks (e.g., nested checklist items).
- `order`: Normalized index enforced by Mongoose `pre('save')` hooks.

## 3. Key Design Trade-Offs

1. **Y.Array of Y.Maps with Y.Text vs. Plain JSON Overwrites**:
   - Storing each block as a `Y.Map` whose `content` is a `Y.Text` allows User A to type in Paragraph 1 while User B inserts a Code Block at index 4 without any structural overwrite, and even concurrent edits inside the same paragraph converge deterministically.
2. **Localized Operational Block-Locking**:
   - While Yjs guarantees mathematical convergence, UX clarity improves when collaborators see who is actively editing a block. Soft operational locks with a 30s TTL and automatic disconnect cleanup prevent accidental simultaneous edits on the same block while never deadlocking a document.
3. **Mongoose Pre-Save AST Validation + Binary Yjs State**:
   - Persisting both the human-queryable `blocks` AST array and the binary `yjsState` Buffer gives fast REST queries/exports AND lossless CRDT vector-clock continuity across server restarts.

- **CRDT Engine:** Yjs binary updates ensure conflict-free multi-user editing.

- **Sanitization:** All exported HTML and DOC payloads pass through DOMPurify.

- **CRDT Convergence:** Stress test confirms zero lost updates across concurrent peers.

- **Word Export:** Serves sanitized HTML with application/msword MIME headers.

- **Diagram Preservation:** Keeps Mermaid diagram blocks intact during export.

- **Access Control:** Owner can toggle sharing, regenerate codes, or block users live.

- **List Styles:** Formats ordered Roman, alpha, and decimal markers during export.

- **Stress Testing:** Run npm run stress-test from workspace root to verify CRDT load.

- **Multi-Format Export:** Supports sanitized HTML, MS Word (.doc), and PDFKit (.pdf).

- **JSDOM Isolation:** Provides isolated DOM window for server-side DOMPurify checks.

- **Filename Safety:** Sanitizes document titles for Content-Disposition headers.

- **QA Metrics:** Stress test reports sync latency and final AST block consistency.

- **Deployment:** Cloudflare Pages frontend + Render backend with 10-min /health cron.
