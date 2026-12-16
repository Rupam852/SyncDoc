import { Server as SocketIOServer, Socket } from 'socket.io';
import * as Y from 'yjs';
import { IASTNode, SyncDocument } from '../../../subhankari-database/src/models/Document';
import { sanitizeAST, sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';

export interface UserPresence {
  socketId: string;
  userId: string;
  userName: string;
  color: string;
  avatarUrl?: string;
  activeBlockId: string | null;
  cursorOffset: number;
  selectionEnd: number;
  lastSeen: number;
}

export interface BlockLock {
  blockId: string;
  socketId: string;
  userId: string;
  userName: string;
  color: string;
  acquiredAt: number;
  expiresAt: number;
}

interface RoomState {
  docId: string;
  ydoc: Y.Doc;
  presence: Map<string, UserPresence>;
  locks: Map<string, BlockLock>;
  roles: Map<string, 'owner' | 'full' | 'write' | 'read'>;
  persistTimer: NodeJS.Timeout | null;
  isPersisting: boolean;
}

const LOCK_TTL_MS = 30_000;
const PERSIST_DEBOUNCE_MS = 800;

const rooms = new Map<string, RoomState>();
const pendingRooms = new Map<string, Promise<RoomState | null>>();
let ioInstance: SocketIOServer | null = null;

export function notifyUser(userId: string, event: string, payload: unknown): void {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function enforceRoomAccess(
  docId: string,
  targetUserId: string,
  nextRole: 'read' | 'write' | 'full' | 'removed'
): void {
  const room = rooms.get(docId);
  if (room && ioInstance) {
    let locksChanged = false;
    let presenceChanged = false;

    for (const [sockId, pres] of room.presence.entries()) {
      if (pres.userId !== targetUserId) continue;

      if (nextRole === 'removed') {
        room.presence.delete(sockId);
        room.roles.delete(sockId);
        presenceChanged = true;
        for (const [blockId, lock] of room.locks.entries()) {
          if (lock.socketId === sockId) {
            room.locks.delete(blockId);
            locksChanged = true;
          }
        }
        const sock = ioInstance.sockets.sockets.get(sockId);
        if (sock) {
          sock.emit('access-revoked', { docId, reason: 'Access was removed by the document owner.' });
          void sock.leave(docId);
        }
      } else {
        room.roles.set(sockId, nextRole);
        if (nextRole === 'read') {
          for (const [blockId, lock] of room.locks.entries()) {
            if (lock.socketId === sockId) {
              room.locks.delete(blockId);
              locksChanged = true;
            }
          }
        }
        ioInstance.to(sockId).emit('access-updated', { docId, role: nextRole });
      }
    }

    if (presenceChanged || locksChanged) {
      broadcastRoomState(ioInstance, room);
    }
  }

  notifyUser(targetUserId, 'documents-changed', { docId, action: nextRole });
}

export function revokeAllSharedAccess(docId: string, ownerId: string, affectedUserIds: string[]): void {
  for (const uid of affectedUserIds) {
    enforceRoomAccess(docId, uid, 'removed');
  }
  const room = rooms.get(docId);
  if (room && ioInstance) {
    for (const [sockId, pres] of room.presence.entries()) {
      if (pres.userId !== ownerId) {
        enforceRoomAccess(docId, pres.userId, 'removed');
      }
    }
  }
}

export function notifySharingToggled(
  docId: string,
  isSharingEnabled: boolean,
  ownerId: string,
  ownerName: string,
  ownerEmail: string,
  sharedUserIds: string[]
): void {
  const room = rooms.get(docId);
  if (!isSharingEnabled && room && ioInstance) {
    let locksChanged = false;
    let presenceChanged = false;

    for (const [sockId, pres] of room.presence.entries()) {
      if (pres.userId === ownerId) continue;
      room.presence.delete(sockId);
      room.roles.delete(sockId);
      presenceChanged = true;

      for (const [blockId, lock] of room.locks.entries()) {
        if (lock.socketId === sockId) {
          room.locks.delete(blockId);
          locksChanged = true;
        }
      }

      const sock = ioInstance.sockets.sockets.get(sockId);
      if (sock) {
        sock.emit('sharing-paused', { docId, ownerName, ownerEmail });
        void sock.leave(docId);
      }
    }

    if (presenceChanged || locksChanged) {
      broadcastRoomState(ioInstance, room);
    }
  }

  for (const uid of sharedUserIds) {
    notifyUser(uid, 'documents-changed', { docId, isSharingEnabled });
    if (isSharingEnabled) {
      notifyUser(uid, 'sharing-resumed', { docId });
    } else {
      notifyUser(uid, 'sharing-paused', { docId, ownerName, ownerEmail });
    }
  }
}

/**
 * Converts a plain IASTNode into a Y.Map backed by Y.Text (content) and Y.Array (children).
 */
export function astNodeToYMap(node: IASTNode): Y.Map<unknown> {
  const yNode = new Y.Map<unknown>();
  yNode.set('id', node.id);
  yNode.set('type', node.type);

  const yText = new Y.Text();
  if (node.content) {
    yText.insert(0, node.content);
  }
  yNode.set('content', yText);

  const yProps = new Y.Map<unknown>();
  if (node.props && typeof node.props === 'object') {
    for (const [k, v] of Object.entries(node.props)) {
      yProps.set(k, v);
    }
  }
  yNode.set('props', yProps);

  const yChildren = new Y.Array<Y.Map<unknown>>();
  if (Array.isArray(node.children) && node.children.length > 0) {
    yChildren.insert(
      0,
      node.children.map((child) => astNodeToYMap(child))
    );
  }
  yNode.set('children', yChildren);
  yNode.set('updatedBy', node.updatedBy || 'System');
  return yNode;
}

/**
 * Converts a Y.Map back into a plain IASTNode for Mongoose persistence and export.
 */
export function yMapToASTNode(yNode: Y.Map<unknown>, order: number): IASTNode {
  const yContent = yNode.get('content');
  const content = yContent instanceof Y.Text ? yContent.toString() : String(yContent || '');

  const yProps = yNode.get('props');
  const props: Record<string, unknown> = {};
  if (yProps instanceof Y.Map) {
    yProps.forEach((v, k) => {
      props[k] = v;
    });
  } else if (yProps && typeof yProps === 'object') {
    Object.assign(props, yProps);
  }

  const yChildren = yNode.get('children');
  const children: IASTNode[] = [];
  if (yChildren instanceof Y.Array) {
    yChildren.forEach((child, idx) => {
      if (child instanceof Y.Map) {
        children.push(yMapToASTNode(child, idx));
      }
    });
  }

  return {
    id: String(yNode.get('id') || ''),
    type: (yNode.get('type') as IASTNode['type']) || 'paragraph',
    content,
    props,
    children,
    order,
    updatedBy: String(yNode.get('updatedBy') || 'Anonymous'),
    updatedAt: new Date(),
  };
}

export function yDocToAST(ydoc: Y.Doc): { title: string; icon: string; blocks: IASTNode[] } {
  const yMeta = ydoc.getMap<unknown>('meta');
  const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');

  const blocks: IASTNode[] = [];
  yBlocks.forEach((yNode, idx) => {
    if (yNode instanceof Y.Map) {
      blocks.push(yMapToASTNode(yNode, idx));
    }
  });

  return {
    title: String(yMeta.get('title') || 'Untitled Document'),
    icon: String(yMeta.get('icon') || '📄'),
    blocks,
  };
}

function hydrateYDocFromDocument(
  ydoc: Y.Doc,
  doc: { title: string; icon: string; blocks: IASTNode[]; yjsState?: Buffer }
): void {
  if (doc.yjsState && doc.yjsState.length > 0) {
    Y.applyUpdate(ydoc, new Uint8Array(doc.yjsState), 'db-hydrate');
    return;
  }

  ydoc.transact(() => {
    const yMeta = ydoc.getMap<unknown>('meta');
    yMeta.set('title', doc.title || 'Untitled Document');
    yMeta.set('icon', doc.icon || '📄');

    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    if (yBlocks.length === 0 && Array.isArray(doc.blocks)) {
      yBlocks.insert(
        0,
        doc.blocks.map((b) => astNodeToYMap(b))
      );
    }
  }, 'db-hydrate');
}

async function getOrCreateRoom(docId: string): Promise<RoomState | null> {
  const existing = rooms.get(docId);
  if (existing) return existing;

  const inflight = pendingRooms.get(docId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const doc = await SyncDocument.findById(docId).select('+yjsState');
      if (!doc) return null;

      const ydoc = new Y.Doc();
      hydrateYDocFromDocument(ydoc, doc);

      const room: RoomState = {
        docId,
        ydoc,
        presence: new Map(),
        locks: new Map(),
        roles: new Map(),
        persistTimer: null,
        isPersisting: false,
      };

      rooms.set(docId, room);
      return room;
    } finally {
      pendingRooms.delete(docId);
    }
  })();

  pendingRooms.set(docId, promise);
  return promise;
}

export async function persistRoomNow(docId: string): Promise<void> {
  const room = rooms.get(docId);
  if (!room || room.isPersisting) return;

  room.isPersisting = true;
  try {
    const { title, icon, blocks } = yDocToAST(room.ydoc);
    const sanitizedBlocks = sanitizeAST(blocks);
    const yjsState = Buffer.from(Y.encodeStateAsUpdate(room.ydoc));

    const doc = await SyncDocument.findById(docId);
    if (!doc) return;

    doc.title = sanitizeBlockContent(title) || 'Untitled Document';
    doc.icon = icon || '📄';
    doc.blocks = sanitizedBlocks;
    doc.yjsState = yjsState;
    await doc.save();
  } catch (err) {
    console.error(`[YjsSync] Failed to persist room ${docId}:`, err);
  } finally {
    room.isPersisting = false;
  }
}

function schedulePersist(docId: string): void {
  const room = rooms.get(docId);
  if (!room) return;

  if (room.persistTimer) {
    clearTimeout(room.persistTimer);
  }
  room.persistTimer = setTimeout(() => {
    room.persistTimer = null;
    void persistRoomNow(docId);
  }, PERSIST_DEBOUNCE_MS);
}

export function syncRoomTitle(docId: string, nextTitle: string): void {
  const room = rooms.get(docId);
  if (!room || !ioInstance) return;

  const yMeta = room.ydoc.getMap<unknown>('meta');
  if (yMeta.get('title') === nextTitle) return;

  const beforeState = Y.encodeStateVector(room.ydoc);
  room.ydoc.transact(() => {
    yMeta.set('title', nextTitle);
  }, 'rest-sync');
  const diff = Y.encodeStateAsUpdate(room.ydoc, beforeState);

  ioInstance.to(docId).emit('yjs-update', {
    docId,
    update: Array.from(diff),
  });
}

export function invalidateRoomCache(docId: string): void {
  const room = rooms.get(docId);
  if (room) {
    if (room.persistTimer) clearTimeout(room.persistTimer);
    room.ydoc.destroy();
    rooms.delete(docId);
  }
}

export function getRoomSnapshot(docId: string): {
  activeUsers: UserPresence[];
  locks: BlockLock[];
} | null {
  const room = rooms.get(docId);
  if (!room) return null;
  pruneExpiredLocks(room);
  return {
    activeUsers: Array.from(room.presence.values()),
    locks: Array.from(room.locks.values()),
  };
}

function pruneExpiredLocks(room: RoomState): boolean {
  const now = Date.now();
  let changed = false;
  for (const [blockId, lock] of room.locks.entries()) {
    if (lock.expiresAt <= now) {
      room.locks.delete(blockId);
      changed = true;
    }
  }
  return changed;
}

function broadcastRoomState(io: SocketIOServer, room: RoomState): void {
  pruneExpiredLocks(room);
  io.to(room.docId).emit('presence-update', {
    docId: room.docId,
    users: Array.from(room.presence.values()),
  });
  io.to(room.docId).emit('locks-update', {
    docId: room.docId,
    locks: Array.from(room.locks.values()),
  });
}

export function setupYjsSocketServer(io: SocketIOServer): void {
  ioInstance = io;
  // Periodically prune expired block locks
  setInterval(() => {
    for (const room of rooms.values()) {
      if (pruneExpiredLocks(room)) {
        io.to(room.docId).emit('locks-update', {
          docId: room.docId,
          locks: Array.from(room.locks.values()),
        });
      }
    }
  }, 5000);

  io.on('connection', (socket: Socket) => {
    const joinedRooms = new Set<string>();

    socket.on('register-user', (payload: { userId?: string }) => {
      if (payload?.userId) {
        void socket.join(`user:${payload.userId}`);
      }
    });

    socket.on(
      'join-document',
      async (payload: {
        docId: string;
        user: { id: string; name: string; color?: string; avatarUrl?: string };
      }) => {
        try {
          const { docId, user } = payload || {};
          if (!docId || !user?.name) {
            socket.emit('sync-error', { message: 'docId and user.name are required' });
            return;
          }

          const doc = await SyncDocument.findById(docId)
            .select('ownerId ownerEmail createdBy visibility isSharingEnabled sharedWith blockedUsers')
            .lean();
          if (!doc) {
            socket.emit('sync-error', { message: 'Document not found' });
            return;
          }

          let role: 'owner' | 'full' | 'write' | 'read' | null = null;
          let isPausedForUser = false;

          if (doc.ownerId && String(doc.ownerId) === user.id) {
            role = 'owner';
          } else {
            const isBlocked = (doc.blockedUsers || []).some((b) => b.userId === user.id);
            if (isBlocked) {
              socket.emit('access-revoked', { docId, reason: 'You have been blocked from this file by the owner.' });
              return;
            }
            const sharedEntry = (doc.sharedWith || []).find((s) => s.userId === user.id);
            if (sharedEntry) {
              if (!doc.isSharingEnabled) {
                isPausedForUser = true;
              } else {
                role = sharedEntry.role;
              }
            } else if (!doc.ownerId && doc.visibility === 'shared') {
              role = 'write';
            }
          }

          if (isPausedForUser) {
            socket.emit('sharing-paused', {
              docId,
              ownerName: doc.createdBy || 'Document Owner',
              ownerEmail: doc.ownerEmail || '',
            });
            return;
          }

          if (!role) {
            socket.emit('access-revoked', { docId, reason: 'You do not have access to this private document.' });
            return;
          }

          const room = await getOrCreateRoom(docId);
          if (!room) {
            socket.emit('sync-error', { message: 'Document not found' });
            return;
          }

          await socket.join(docId);
          joinedRooms.add(docId);
          room.roles.set(socket.id, role);

          room.presence.set(socket.id, {
            socketId: socket.id,
            userId: user.id || socket.id,
            userName: sanitizeBlockContent(user.name).slice(0, 40) || 'Collaborator',
            color: user.color || '#6366f1',
            avatarUrl: user.avatarUrl || '',
            activeBlockId: null,
            cursorOffset: 0,
            selectionEnd: 0,
            lastSeen: Date.now(),
          });

          const fullState = Y.encodeStateAsUpdate(room.ydoc);
          socket.emit('sync-state', {
            docId,
            update: Array.from(fullState),
          });

          broadcastRoomState(io, room);
        } catch (err) {
          console.error('[YjsSync] join-document error:', err);
          socket.emit('sync-error', { message: 'Failed to join document room' });
        }
      }
    );

    socket.on(
      'yjs-update',
      (payload: { docId: string; update: number[] | Uint8Array }) => {
        const { docId, update } = payload || {};
        if (!docId || !update) return;

        const room = rooms.get(docId);
        if (!room) return;

        const role = room.roles.get(socket.id);
        if (!role || role === 'read') {
          socket.emit('access-denied', { docId, message: 'Read-only access cannot modify this document.' });
          return;
        }

        try {
          const binary = update instanceof Uint8Array ? update : new Uint8Array(update);
          Y.applyUpdate(room.ydoc, binary, socket.id);

          // Relay delta to all other clients in the room
          socket.to(docId).emit('yjs-update', {
            docId,
            update: Array.from(binary),
            senderSocketId: socket.id,
          });

          schedulePersist(docId);
        } catch (err) {
          console.error('[YjsSync] yjs-update error:', err);
        }
      }
    );

    socket.on(
      'presence-cursor',
      (payload: {
        docId: string;
        activeBlockId: string | null;
        cursorOffset?: number;
        selectionEnd?: number;
      }) => {
        const { docId, activeBlockId, cursorOffset = 0, selectionEnd = 0 } = payload || {};
        const room = rooms.get(docId);
        if (!room) return;

        const role = room.roles.get(socket.id);
        if (!role || role === 'read') {
          socket.emit('access-denied', { docId, message: 'Read-only access cannot modify this document.' });
          return;
        }

        const existing = room.presence.get(socket.id);
        if (!existing) return;

        existing.activeBlockId = activeBlockId;
        existing.cursorOffset = cursorOffset;
        existing.selectionEnd = selectionEnd;
        existing.lastSeen = Date.now();

        io.to(docId).emit('presence-update', {
          docId,
          users: Array.from(room.presence.values()),
        });
      }
    );

    socket.on('block-lock', (payload: { docId: string; blockId: string }) => {
      const { docId, blockId } = payload || {};
      const room = rooms.get(docId);
      if (!room || !blockId) return;

      const role = room.roles.get(socket.id);
      if (!role || role === 'read') return;

      pruneExpiredLocks(room);
      const user = room.presence.get(socket.id);
      if (!user) return;

      const existingLock = room.locks.get(blockId);
      if (existingLock && existingLock.socketId !== socket.id) {
        socket.emit('lock-denied', {
          docId,
          blockId,
          lockedBy: existingLock.userName,
        });
        return;
      }

      // A single editor can only hold one active block lock at a time
      for (const [otherBlockId, lock] of room.locks.entries()) {
        if (lock.socketId === socket.id && otherBlockId !== blockId) {
          room.locks.delete(otherBlockId);
        }
      }

      const now = Date.now();
      room.locks.set(blockId, {
        blockId,
        socketId: socket.id,
        userId: user.userId,
        userName: user.userName,
        color: user.color,
        acquiredAt: existingLock?.acquiredAt || now,
        expiresAt: now + LOCK_TTL_MS,
      });

      io.to(docId).emit('locks-update', {
        docId,
        locks: Array.from(room.locks.values()),
      });
    });

    socket.on('block-unlock', (payload: { docId: string; blockId: string }) => {
      const { docId, blockId } = payload || {};
      const room = rooms.get(docId);
      if (!room || !blockId) return;

      const existingLock = room.locks.get(blockId);
      if (existingLock && existingLock.socketId === socket.id) {
        room.locks.delete(blockId);
        io.to(docId).emit('locks-update', {
          docId,
          locks: Array.from(room.locks.values()),
        });
      }
    });

    socket.on('leave-document', async (payload: { docId: string }) => {
      const docId = payload?.docId;
      if (!docId) return;
      await socket.leave(docId);
      joinedRooms.delete(docId);

      const room = rooms.get(docId);
      if (room) {
        room.presence.delete(socket.id);
        for (const [blockId, lock] of room.locks.entries()) {
          if (lock.socketId === socket.id) {
            room.locks.delete(blockId);
          }
        }
        broadcastRoomState(io, room);
      }
    });

    socket.on('disconnect', () => {
      for (const docId of joinedRooms) {
        const room = rooms.get(docId);
        if (!room) continue;
        room.presence.delete(socket.id);
        for (const [blockId, lock] of room.locks.entries()) {
          if (lock.socketId === socket.id) {
            room.locks.delete(blockId);
          }
        }
        broadcastRoomState(io, room);
      }
      joinedRooms.clear();
    });
  });
}

// Room Manager: maintains active Y.Doc instances per document ID.

// Snapshot Persistence: flushes merged Y.Doc binary updates safely to MongoDB Atlas.
