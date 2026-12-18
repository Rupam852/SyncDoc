import { io, Socket } from 'socket.io-client';
import * as Y from 'yjs';
import { v4 as uuidv4 } from 'uuid';

const API_BASE = process.env.STRESS_API_URL || 'http://localhost:5000';
const CLIENT_COUNT = 10;

interface ClientHandle {
  index: number;
  name: string;
  socket: Socket;
  ydoc: Y.Doc;
  synced: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createYBlock(id: string, type: string, content: string, author: string): Y.Map<unknown> {
  const yNode = new Y.Map<unknown>();
  yNode.set('id', id);
  yNode.set('type', type);
  const yText = new Y.Text();
  yText.insert(0, content);
  yNode.set('content', yText);
  const yProps = new Y.Map<unknown>();
  if (type === 'code') yProps.set('language', 'typescript');
  if (type === 'heading') yProps.set('level', 2);
  yNode.set('props', yProps);
  yNode.set('children', new Y.Array<Y.Map<unknown>>());
  yNode.set('updatedBy', author);
  return yNode;
}

function snapshotBlocks(ydoc: Y.Doc): Array<{ id: string; type: string; content: string }> {
  const arr = ydoc.getArray<Y.Map<unknown>>('blocks');
  const out: Array<{ id: string; type: string; content: string }> = [];
  arr.forEach((m) => {
    const c = m.get('content');
    out.push({
      id: String(m.get('id')),
      type: String(m.get('type')),
      content: c instanceof Y.Text ? c.toString() : String(c || ''),
    });
  });
  return out;
}

async function runStressTest() {
  console.log(`\n🚀 Starting SyncDoc 10-Client Concurrent CRDT Stress Test against ${API_BASE}\n`);

  // 1. Create a dedicated test document via REST
  const createRes = await fetch(`${API_BASE}/api/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: `StressTest-${Date.now()}`,
      icon: '🧪',
      createdBy: 'StressTester',
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Failed to create test document: ${createRes.status} ${await createRes.text()}`);
  }

  const { document: createdDoc } = (await createRes.json()) as {
    document: { _id: string; blocks: Array<{ id: string }> };
  };
  const docId = createdDoc._id;
  console.log(`✅ Created test document ${docId}`);

  const clients: ClientHandle[] = [];

  try {
    // 2. Connect 10 concurrent Socket.io + Yjs clients
    await Promise.all(
      Array.from({ length: CLIENT_COUNT }, (_, idx) => {
        return new Promise<void>((resolve, reject) => {
          const ydoc = new Y.Doc();
          const socket = io(API_BASE, { transports: ['websocket'] });
          const name = `Client-${idx + 1}`;
          const handle: ClientHandle = { index: idx, name, socket, ydoc, synced: false };
          clients.push(handle);

          const timeout = setTimeout(() => reject(new Error(`${name} sync timeout`)), 10000);

          ydoc.on('update', (update: Uint8Array, origin: unknown) => {
            if (origin !== 'remote') {
              socket.emit('yjs-update', { docId, update: Array.from(update) });
            }
          });

          socket.on('sync-state', (payload: { docId: string; update: number[] }) => {
            if (payload.docId !== docId) return;
            Y.applyUpdate(ydoc, new Uint8Array(payload.update), 'remote');
            handle.synced = true;
            clearTimeout(timeout);
            resolve();
          });

          socket.on('yjs-update', (payload: { docId: string; update: number[] }) => {
            if (payload.docId !== docId) return;
            Y.applyUpdate(ydoc, new Uint8Array(payload.update), 'remote');
          });

          socket.on('connect', () => {
            socket.emit('join-document', {
              docId,
              user: { id: `stress-${idx + 1}`, name, color: '#6366f1' },
            });
          });

          socket.on('connect_error', (err) => {
            clearTimeout(timeout);
            reject(err);
          });
        });
      })
    );

    console.log(`✅ All ${CLIENT_COUNT} clients connected & synced initial state.`);

    // 3. Fire simultaneous edits across all 10 clients
    const markers: string[] = [];
    await Promise.all(
      clients.map(async (client) => {
        const marker = `MARKER_C${client.index + 1}_${uuidv4().slice(0, 6)}`;
        markers.push(marker);

        const blockId = uuidv4();
        const blockType = client.index % 2 === 0 ? 'paragraph' : 'code';

        // Client 1 also injects an XSS payload to verify DOMPurify sanitization on export/save
        const content =
          client.index === 0
            ? `${marker} <script>alert("XSS")</script><img src=x onerror="alert(1)"> Safe text`
            : `${marker} Concurrent edit from ${client.name}`;

        client.socket.emit('block-lock', { docId, blockId });
        client.ydoc.transact(() => {
          const yBlocks = client.ydoc.getArray<Y.Map<unknown>>('blocks');
          yBlocks.push([createYBlock(blockId, blockType, content, client.name)]);
        }, 'local');

        await sleep(30 + Math.random() * 60);
        client.socket.emit('block-unlock', { docId, blockId });
      })
    );

    // Wait for Yjs delta propagation & debounced MongoDB persistence
    await sleep(2000);

    // 4. Verify CRDT convergence across all 10 clients
    const baseline = JSON.stringify(snapshotBlocks(clients[0].ydoc));
    for (let i = 1; i < clients.length; i++) {
      const current = JSON.stringify(snapshotBlocks(clients[i].ydoc));
      if (current !== baseline) {
        console.error('Client-1 count:', snapshotBlocks(clients[0].ydoc).length, `${clients[i].name} count:`, snapshotBlocks(clients[i].ydoc).length);
        console.error('Client-1:', baseline.slice(0, 300));
        console.error(`${clients[i].name}:`, current.slice(0, 300));
        throw new Error(`CRDT divergence detected between Client-1 and ${clients[i].name}!`);
      }
    }
    console.log(`✅ CRDT Convergence: All ${CLIENT_COUNT} clients have identical AST state.`);

    // 5. Verify zero data loss (all 10 markers present)
    const finalBlocks = snapshotBlocks(clients[0].ydoc);
    const joinedText = finalBlocks.map((b) => b.content).join('\n');
    for (const marker of markers) {
      if (!joinedText.includes(marker)) {
        throw new Error(`Data loss detected! Missing marker: ${marker}`);
      }
    }
    console.log(`✅ Zero Data Loss: All ${markers.length} concurrent block insertions preserved.`);

    // 6. Verify HTML export & DOMPurify XSS sanitization
    const htmlRes = await fetch(`${API_BASE}/api/documents/${docId}/export/html`);
    if (!htmlRes.ok) throw new Error(`HTML export failed: ${htmlRes.status}`);
    const html = await htmlRes.text();
    if (html.includes('<script>') || html.includes('onerror=')) {
      throw new Error('XSS Sanitization failed! Dangerous payload found in HTML export.');
    }
    console.log(`✅ Security Check: DOMPurify stripped XSS payloads from HTML export.`);

    // 7. Verify PDF export
    const pdfRes = await fetch(`${API_BASE}/api/documents/${docId}/export/pdf`);
    if (!pdfRes.ok) throw new Error(`PDF export failed: ${pdfRes.status}`);
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    if (!pdfBuf.subarray(0, 5).toString().startsWith('%PDF-')) {
      throw new Error('PDF export did not return a valid PDF header.');
    }
    console.log(`✅ PDF Export: Generated valid ${pdfBuf.length} byte PDF.`);

    console.log('\n🎉 ALL 10-CLIENT STRESS TEST ASSERTIONS PASSED!\n');
  } finally {
    for (const c of clients) {
      c.socket.disconnect();
      c.ydoc.destroy();
    }
    // Clean up test document
    await fetch(`${API_BASE}/api/documents/${docId}`, { method: 'DELETE' }).catch(() => {});
  }
}

runStressTest()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ Stress test failed:', err);
    process.exit(1);
  });

// Stress Test: benchmarks concurrent Socket.IO clients editing Yjs rooms.
