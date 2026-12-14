# SyncDoc — Real-Time Collaborative AST Document Engine

**SyncDoc** is a real-time collaborative block-based document editor built with **structural AST (Abstract Syntax Tree) conflict resolution**, **Yjs CRDT synchronization**, **MongoDB Mongoose hierarchical validation**, **DOMPurify XSS sanitization**, and **safe HTML/PDF export**.

---

## Team Members, Folders & GitHub Branches (Infotact Solutions)

| Member | Folder | GitHub Branch | Role & Ownership | Contact |
| :--- | :--- | :--- | :--- | :--- |
| **Rupam Bairagya** | `rupam-frontend/` | `rupam` | Frontend Lead (React, TypeScript, Tailwind + shadcn/ui Block Editor, Live Presence & AST Inspector) | rupambairagya08@gmail.com |
| **Anish Das** | `anish-backend/` | `anish` | Backend Lead (Express REST APIs, Socket.io, Yjs CRDT Room Engine, Block Locking) | dasanish157@gmail.com |
| **Subhankari Mondal** | `subhankari-database/` | `subhankari` | Database Lead (MongoDB Atlas, Recursive AST Mongoose Schemas, Pre-Save Integrity Hooks, Seeder) | subhankarim303@gmail.com |
| **Mistu Naskar** | `mistu-security-qa/` | `mistu` | Security, Export & QA Lead (DOMPurify XSS Sanitization, HTML/PDF Export Pipeline, 10-Client Stress Test, Architecture Docs) | mammamroy75@gmail.com |

---

## Quick Start

### 1. Install All Workspace Dependencies
```bash
npm install
```

### 2. Environment Setup
Copy `.env.example` to `anish-backend/.env` and set your `MONGODB_URI`:
```bash
cp .env.example anish-backend/.env
```

### 3. Seed Sample Documents & Start Servers
```bash
npm run seed          # Seeds 3 sample collaborative documents in MongoDB
npm run dev:backend   # Starts Express + Socket.io + Yjs on http://localhost:5000
npm run dev:frontend  # Starts React + Vite UI on http://localhost:5173
```

### 4. Run 10-Client Concurrency Stress Test
With the backend running on port `5000`:
```bash
npm run stress-test
```

See [mistu-security-qa/docs/ARCHITECTURE.md](mistu-security-qa/docs/ARCHITECTURE.md) for the full Markdown ↔ AST JSON ↔ Yjs CRDT ↔ MongoDB architecture diagram and design trade-offs.
