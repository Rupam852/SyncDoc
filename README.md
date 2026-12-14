# SyncDoc — Real-Time Collaborative AST Document Engine

**SyncDoc** is a real-time collaborative block-based document editor built with **structural AST (Abstract Syntax Tree) conflict resolution**, **Yjs CRDT synchronization**, **MongoDB Mongoose hierarchical validation**, **DOMPurify XSS sanitization**, and **safe HTML/PDF export**.

---

## Team Members & Branch Ownership (Infotact Solutions)

| Member | Role & Ownership | Git Branch | Contact |
| :--- | :--- | :--- | :--- |
| **Rupam Bairagya** | Frontend Lead (React, TypeScript, Tailwind + shadcn/ui Block Editor, Live Presence & AST Inspector) | `rupam` | rupambairagya08@gmail.com |
| **Anish Das** | Backend Lead (Express REST APIs, Socket.io, Yjs CRDT Room Engine, Block Locking) | `anish` | dasanish157@gmail.com |
| **Subhankari Mondal** | Database Lead (MongoDB Atlas, Recursive AST Mongoose Schemas, Pre-Save Integrity Hooks, Seeder) | `subhankari` | subhankarim303@gmail.com |
| **Mistu Naskar** | Security, Export & QA Lead (DOMPurify XSS Sanitization, HTML/PDF Export Pipeline, 10-Client Stress Test, Architecture Docs) | `mistu` | mammamroy75@gmail.com |

---

## Quick Start

### 1. Environment Setup
Copy `.env.example` to `backend/.env` and set your `MONGODB_URI`:
```bash
cp .env.example backend/.env
```

### 2. Backend (Express + Socket.io + Yjs + MongoDB)
```bash
cd backend
npm install
npm run seed      # Optional: seeds 3 sample collaborative documents
npm run dev       # Starts API + WebSocket server on http://localhost:5000
```

### 3. Frontend (React + Vite + Tailwind CSS)
```bash
cd frontend
npm install
npm run dev       # Starts UI on http://localhost:5173
```

### 4. Run 10-Client Concurrency Stress Test
With the backend running on port `5000`:
```bash
cd backend
npm run stress-test
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full Markdown ↔ AST JSON ↔ Yjs CRDT ↔ MongoDB architecture diagram and design trade-offs.
