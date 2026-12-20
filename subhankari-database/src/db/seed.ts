import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(__dirname, '../../../anish-backend/.env') });

import { v4 as uuidv4 } from 'uuid';
import { connectDB, disconnectDB } from '../config/db';
import { SyncDocument, IASTNode } from '../models/Document';

export const SAMPLE_DOCUMENTS: Array<{
  title: string;
  icon: string;
  createdBy: string;
  tags: string[];
  blocks: IASTNode[];
}> = [
  {
    title: 'SyncDoc Architecture & CRDT Spec',
    icon: '⚡',
    createdBy: 'Rupam Bairagya',
    tags: ['architecture', 'crdt', 'ast'],
    blocks: [
      {
        id: uuidv4(),
        type: 'heading',
        content: 'Real-Time Structural AST Collaboration',
        props: { level: 1 },
        children: [],
        order: 0,
        updatedBy: 'Rupam Bairagya',
      },
      {
        id: uuidv4(),
        type: 'paragraph',
        content:
          'SyncDoc eliminates destructive plain-text merge overwrites by representing every document as a hierarchical Abstract Syntax Tree (AST) backed by Yjs CRDTs.',
        props: {},
        children: [],
        order: 1,
        updatedBy: 'Anish Das',
      },
      {
        id: uuidv4(),
        type: 'callout',
        content:
          'Each block carries a deterministic UUID, type, props, and nested children—allowing User A to edit a paragraph while User B inserts a code block below without conflict.',
        props: { tone: 'info' },
        children: [],
        order: 2,
        updatedBy: 'Subhankari Mondal',
      },
      {
        id: uuidv4(),
        type: 'heading',
        content: 'Mongoose Pre-Save AST Integrity',
        props: { level: 2 },
        children: [],
        order: 3,
        updatedBy: 'Subhankari Mondal',
      },
      {
        id: uuidv4(),
        type: 'code',
        content: `function validateAndNormalizeAST(nodes: IASTNode[], seenIds: Set<string>, depth: number) {\n  if (depth > MAX_AST_DEPTH) throw new Error('Max depth exceeded');\n  nodes.forEach((node, idx) => {\n    if (seenIds.has(node.id)) throw new Error('Duplicate node ID');\n    seenIds.add(node.id);\n    node.order = idx;\n  });\n}`,
        props: { language: 'typescript' },
        children: [],
        order: 4,
        updatedBy: 'Anish Das',
      },
      {
        id: uuidv4(),
        type: 'list',
        content: 'Yjs CRDT binary state synchronization over Socket.io',
        props: { listType: 'check', checked: true },
        children: [
          {
            id: uuidv4(),
            type: 'list',
            content: 'Localized block-level locking & live presence indicators',
            props: { listType: 'check', checked: true },
            children: [],
            order: 0,
            updatedBy: 'Rupam Bairagya',
          },
        ],
        order: 5,
        updatedBy: 'Mistu Naskar',
      },
    ],
  },
  {
    title: 'Infotact Internship — Team Ownership',
    icon: '🚀',
    createdBy: 'Anish Das',
    tags: ['team', 'infotact', 'sprint'],
    blocks: [
      {
        id: uuidv4(),
        type: 'heading',
        content: 'Team Roles & Module Ownership',
        props: { level: 1 },
        children: [],
        order: 0,
        updatedBy: 'Rupam Bairagya',
      },
      {
        id: uuidv4(),
        type: 'list',
        content: 'Rupam Bairagya — React Block Editor UI, Live Presence & AST Inspector',
        props: { listType: 'ordered' },
        children: [],
        order: 1,
        updatedBy: 'Rupam Bairagya',
      },
      {
        id: uuidv4(),
        type: 'list',
        content: 'Anish Das — Express REST APIs, Socket.io & Yjs Synchronization Engine',
        props: { listType: 'ordered' },
        children: [],
        order: 2,
        updatedBy: 'Anish Das',
      },
      {
        id: uuidv4(),
        type: 'list',
        content: 'Subhankari Mondal — MongoDB Atlas, Recursive AST Schemas & Pre-Save Hooks',
        props: { listType: 'ordered' },
        children: [],
        order: 3,
        updatedBy: 'Subhankari Mondal',
      },
      {
        id: uuidv4(),
        type: 'list',
        content: 'Mistu Naskar — DOMPurify XSS Pipeline, HTML/PDF Export & 10-Client Stress Test',
        props: { listType: 'ordered' },
        children: [],
        order: 4,
        updatedBy: 'Mistu Naskar',
      },
    ],
  },
  {
    title: 'Security & XSS Sanitization Playbook',
    icon: '🛡️',
    createdBy: 'Mistu Naskar',
    tags: ['security', 'dompurify', 'export'],
    blocks: [
      {
        id: uuidv4(),
        type: 'heading',
        content: 'Zero-Trust Content Sanitization',
        props: { level: 1 },
        children: [],
        order: 0,
        updatedBy: 'Mistu Naskar',
      },
      {
        id: uuidv4(),
        type: 'blockquote',
        content:
          'Every AST node content string and HTML export pass through strict DOMPurify + JSDOM sanitization before MongoDB persistence or PDF rendering.',
        props: {},
        children: [],
        order: 1,
        updatedBy: 'Mistu Naskar',
      },
      {
        id: uuidv4(),
        type: 'code',
        content: `// Blocked payload example:\n// <img src=x onerror="alert('XSS')">\n// Sanitized output: <img src="x"> (or stripped in plain text blocks)`,
        props: { language: 'javascript' },
        children: [],
        order: 2,
        updatedBy: 'Mistu Naskar',
      },
    ],
  },
];

export async function seedIfEmpty(): Promise<void> {
  const count = await SyncDocument.countDocuments();
  if (count === 0) {
    await SyncDocument.insertMany(SAMPLE_DOCUMENTS);
    console.log(`[Seed] Inserted ${SAMPLE_DOCUMENTS.length} sample SyncDoc documents.`);
  }
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedIfEmpty();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    }
  })();
}

// Seed Script: populates initial sample AST documents for onboarding.

// Onboarding Data: creates starter collaborative AST documents with code and diagram blocks.
