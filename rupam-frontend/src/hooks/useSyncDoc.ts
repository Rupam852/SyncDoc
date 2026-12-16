import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import * as Y from 'yjs';
import { v4 as uuidv4 } from 'uuid';
import {
  ASTNode,
  ASTNodeProps,
  ASTNodeType,
  BlockLock,
  CollaboratorIdentity,
  UserPresence,
} from '@/types/ast';

const WS_URL = import.meta.env.VITE_WS_URL || '';

function yMapToASTNode(yNode: Y.Map<unknown>, order: number): ASTNode {
  const yContent = yNode.get('content');
  const content = yContent instanceof Y.Text ? yContent.toString() : String(yContent || '');

  const yProps = yNode.get('props');
  const props: ASTNodeProps = {};
  if (yProps instanceof Y.Map) {
    yProps.forEach((v, k) => {
      props[k] = v;
    });
  }

  const yChildren = yNode.get('children');
  const children: ASTNode[] = [];
  if (yChildren instanceof Y.Array) {
    yChildren.forEach((child, idx) => {
      if (child instanceof Y.Map) {
        children.push(yMapToASTNode(child, idx));
      }
    });
  }

  return {
    id: String(yNode.get('id') || ''),
    type: (yNode.get('type') as ASTNodeType) || 'paragraph',
    content,
    props,
    children,
    order,
    updatedBy: String(yNode.get('updatedBy') || 'Collaborator'),
  };
}

function createYBlock(
  id: string,
  type: ASTNodeType,
  content: string,
  author: string,
  props: ASTNodeProps = {}
): Y.Map<unknown> {
  const yNode = new Y.Map<unknown>();
  yNode.set('id', id);
  yNode.set('type', type);

  const yText = new Y.Text();
  if (content) yText.insert(0, content);
  yNode.set('content', yText);

  const yProps = new Y.Map<unknown>();
  const defaultProps: ASTNodeProps = { ...props };
  if (type === 'heading' && !defaultProps.level) defaultProps.level = 2;
  if (type === 'code' && !defaultProps.language) defaultProps.language = 'typescript';
  if (type === 'list' && !defaultProps.listType) defaultProps.listType = 'bullet';
  if (type === 'callout' && !defaultProps.tone) defaultProps.tone = 'info';

  for (const [k, v] of Object.entries(defaultProps)) {
    yProps.set(k, v);
  }
  yNode.set('props', yProps);
  yNode.set('children', new Y.Array<Y.Map<unknown>>());
  yNode.set('updatedBy', author);
  return yNode;
}

function findYNodeById(
  yArray: Y.Array<Y.Map<unknown>>,
  targetId: string
): { parent: Y.Array<Y.Map<unknown>>; index: number; node: Y.Map<unknown> } | null {
  for (let i = 0; i < yArray.length; i++) {
    const item = yArray.get(i);
    if (item.get('id') === targetId) {
      return { parent: yArray, index: i, node: item };
    }
    const children = item.get('children');
    if (children instanceof Y.Array) {
      const found = findYNodeById(children as Y.Array<Y.Map<unknown>>, targetId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Applies a minimal character-level diff to a Y.Text so concurrent edits
 * inside the same block merge cleanly without replacing the whole string.
 */
function applyMinimalTextDiff(yText: Y.Text, nextValue: string): void {
  const prevValue = yText.toString();
  if (prevValue === nextValue) return;

  let start = 0;
  while (
    start < prevValue.length &&
    start < nextValue.length &&
    prevValue[start] === nextValue[start]
  ) {
    start++;
  }

  let prevEnd = prevValue.length;
  let nextEnd = nextValue.length;
  while (
    prevEnd > start &&
    nextEnd > start &&
    prevValue[prevEnd - 1] === nextValue[nextEnd - 1]
  ) {
    prevEnd--;
    nextEnd--;
  }

  const deleteCount = prevEnd - start;
  const insertText = nextValue.slice(start, nextEnd);

  if (deleteCount > 0) {
    yText.delete(start, deleteCount);
  }
  if (insertText.length > 0) {
    yText.insert(start, insertText);
  }
}

export interface SyncCallbacks {
  onAccessUpdated?: (docId: string, role: 'read' | 'write' | 'full') => void;
  onAccessRevoked?: (docId: string, reason: string) => void;
  onSharingPaused?: (docId: string, ownerName: string, ownerEmail: string) => void;
  onSharingResumed?: (docId: string) => void;
  onDocumentsChanged?: () => void;
}

export function useSyncDoc(
  docId: string | null,
  user: CollaboratorIdentity,
  callbacks?: SyncCallbacks
) {
  const [title, setTitle] = useState('Untitled Document');
  const [icon, setIcon] = useState('📄');
  const [blocks, setBlocks] = useState<ASTNode[]>([]);
  const [connected, setConnected] = useState(false);
  const [syncedDocId, setSyncedDocId] = useState<string | null>(null);
  const synced = Boolean(docId && syncedDocId === docId);
  const [presence, setPresence] = useState<UserPresence[]>([]);
  const [locks, setLocks] = useState<BlockLock[]>([]);
  const [mySocketId, setMySocketId] = useState<string | null>(null);
  const [lastNetworkDeltaAt, setLastNetworkDeltaAt] = useState<number | null>(null);
  const [recentDeltaIds, setRecentDeltaIds] = useState<Record<string, number>>({});

  const ydocRef = useRef<Y.Doc | null>(null);
  const undoManagerRef = useRef<Y.UndoManager | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const callbacksRef = useRef<SyncCallbacks | undefined>(callbacks);
  callbacksRef.current = callbacks;

  const readYDocToState = useCallback((ydoc: Y.Doc) => {
    const yMeta = ydoc.getMap<unknown>('meta');
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');

    const rawTitle = yMeta.get('title');
    setTitle(typeof rawTitle === 'string' ? rawTitle : 'Untitled Document');
    setIcon(String(yMeta.get('icon') || '📄'));

    const parsed: ASTNode[] = [];
    yBlocks.forEach((node, idx) => {
      if (node instanceof Y.Map) {
        parsed.push(yMapToASTNode(node, idx));
      }
    });
    setBlocks(parsed);
  }, []);

  useEffect(() => {
    if (!docId) return;

    setSyncedDocId(null);
    setTitle('');
    setBlocks([]);
    setPresence([]);
    setLocks([]);

    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    const socket = io(WS_URL || undefined, {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    const handleYDocUpdate = (update: Uint8Array, origin: unknown) => {
      readYDocToState(ydoc);
      if (origin !== 'remote') {
        socket.emit('yjs-update', { docId, update: Array.from(update) });
      }
    };

    ydoc.on('update', handleYDocUpdate);

    // Observe deep changes for incoming network delta highlights
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const yMeta = ydoc.getMap<unknown>('meta');
    const undoManager = new Y.UndoManager([yBlocks, yMeta], {
      captureTimeout: 400,
      trackedOrigins: new Set(['local']),
    });
    const syncUndoFlags = () => {
      setCanUndo(undoManager.undoStack.length > 0);
      setCanRedo(undoManager.redoStack.length > 0);
    };
    undoManager.on('stack-item-added', syncUndoFlags);
    undoManager.on('stack-item-popped', syncUndoFlags);
    undoManager.on('stack-cleared', syncUndoFlags);
    undoManagerRef.current = undoManager;
    setCanUndo(false);
    setCanRedo(false);
    const observeDeep = (events: Y.YEvent<Y.AbstractType<unknown>>[], tr: Y.Transaction) => {
      if (tr.origin !== 'remote') return;
      const now = Date.now();
      const updatedIds: Record<string, number> = {};
      for (const ev of events) {
        let target: Y.AbstractType<unknown> | null = ev.target;
        while (target && target.parent && target.parent !== yBlocks) {
          target = target.parent;
        }
        if (target instanceof Y.Map) {
          const id = target.get('id');
          if (typeof id === 'string') {
            updatedIds[id] = now;
          }
        }
      }
      if (Object.keys(updatedIds).length > 0) {
        setRecentDeltaIds((prev) => ({ ...prev, ...updatedIds }));
      }
    };
    yBlocks.observeDeep(observeDeep);

    socket.on('connect', () => {
      setConnected(true);
      setMySocketId(socket.id || null);
      socket.emit('register-user', { userId: user.id });
      socket.emit('join-document', { docId, user });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('sync-state', (payload: { docId: string; update: number[] }) => {
      if (payload.docId !== docId) return;
      Y.applyUpdate(ydoc, new Uint8Array(payload.update), 'remote');
      readYDocToState(ydoc);
      setSyncedDocId(docId);
    });

    socket.on('yjs-update', (payload: { docId: string; update: number[] }) => {
      if (payload.docId !== docId) return;
      Y.applyUpdate(ydoc, new Uint8Array(payload.update), 'remote');
      setLastNetworkDeltaAt(Date.now());
    });

    socket.on('presence-update', (payload: { docId: string; users: UserPresence[] }) => {
      if (payload.docId !== docId) return;
      setPresence(payload.users);
    });

    socket.on('locks-update', (payload: { docId: string; locks: BlockLock[] }) => {
      if (payload.docId !== docId) return;
      setLocks(payload.locks);
    });

    socket.on('access-updated', (payload: { docId: string; role: 'read' | 'write' | 'full' }) => {
      callbacksRef.current?.onAccessUpdated?.(payload.docId, payload.role);
    });

    socket.on('access-revoked', (payload: { docId: string; reason: string }) => {
      callbacksRef.current?.onAccessRevoked?.(payload.docId, payload.reason);
    });

    socket.on('sharing-paused', (payload: { docId: string; ownerName: string; ownerEmail: string }) => {
      if (payload.docId === docId) {
        setPresence([]);
        setLocks([]);
      }
      callbacksRef.current?.onSharingPaused?.(payload.docId, payload.ownerName, payload.ownerEmail);
    });

    socket.on('sharing-resumed', (payload: { docId: string }) => {
      if (payload.docId === docId) {
        socket.emit('join-document', { docId, user });
      }
      callbacksRef.current?.onSharingResumed?.(payload.docId);
    });

    socket.on('documents-changed', () => {
      callbacksRef.current?.onDocumentsChanged?.();
    });

    return () => {
      socket.emit('leave-document', { docId });
      undoManager.destroy();
      undoManagerRef.current = null;
      yBlocks.unobserveDeep(observeDeep);
      ydoc.off('update', handleYDocUpdate);
      socket.disconnect();
      ydoc.destroy();
      ydocRef.current = null;
      socketRef.current = null;
    };
  }, [docId, user.id, user.name, user.color, readYDocToState]);

  // Clear delta highlights after 1.5s
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setRecentDeltaIds((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        for (const [id, ts] of Object.entries(prev)) {
          if (now - ts < 1500) {
            next[id] = ts;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 500);
    return () => clearInterval(timer);
  }, []);

  const updateTitle = useCallback((nextTitle: string) => {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    ydoc.transact(() => {
      ydoc.getMap('meta').set('title', nextTitle);
    }, 'local');
  }, []);

  const updateBlockContent = useCallback(
    (blockId: string, nextContent: string) => {
      const ydoc = ydocRef.current;
      if (!ydoc) return;
        const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
      const found = findYNodeById(yBlocks, blockId);
      if (!found) return;

      ydoc.transact(() => {
        const yText = found.node.get('content');
        if (yText instanceof Y.Text) {
          applyMinimalTextDiff(yText, nextContent);
        } else {
          const fresh = new Y.Text();
          fresh.insert(0, nextContent);
          found.node.set('content', fresh);
        }
        found.node.set('updatedBy', user.name);
      }, 'local');
    },
    [user.name]
  );

  const updateBlockProps = useCallback((blockId: string, nextProps: Partial<ASTNodeProps>) => {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const found = findYNodeById(yBlocks, blockId);
    if (!found) return;

    ydoc.transact(() => {
      let yProps = found.node.get('props');
      if (!(yProps instanceof Y.Map)) {
        yProps = new Y.Map<unknown>();
        found.node.set('props', yProps);
      }
      for (const [k, v] of Object.entries(nextProps)) {
        (yProps as Y.Map<unknown>).set(k, v);
      }
    }, 'local');
  }, []);

  const changeBlockType = useCallback((blockId: string, type: ASTNodeType) => {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const found = findYNodeById(yBlocks, blockId);
    if (!found) return;

    ydoc.transact(() => {
      found.node.set('type', type);
      const yProps = found.node.get('props') as Y.Map<unknown>;
      if (type === 'heading' && !yProps.get('level')) yProps.set('level', 2);
      if (type === 'code' && !yProps.get('language')) yProps.set('language', 'typescript');
      if (type === 'list' && !yProps.get('listType')) yProps.set('listType', 'bullet');
      if (type === 'callout' && !yProps.get('tone')) yProps.set('tone', 'info');
    }, 'local');
  }, []);

  const insertBlockAfter = useCallback(
    (afterBlockId: string | null, type: ASTNodeType = 'paragraph', props?: Partial<ASTNodeProps>): string => {
      const ydoc = ydocRef.current;
      const newId = uuidv4();
      if (!ydoc) return newId;

      const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
      ydoc.transact(() => {
        const yNode = createYBlock(newId, type, '', user.name);
        if (props) {
          const yProps = yNode.get('props') as Y.Map<unknown>;
          for (const [k, v] of Object.entries(props)) {
            if (v !== undefined) yProps.set(k, v);
          }
        }
        if (!afterBlockId) {
          yBlocks.push([yNode]);
        } else {
          const found = findYNodeById(yBlocks, afterBlockId);
          if (found) {
            found.parent.insert(found.index + 1, [yNode]);
          } else {
            yBlocks.push([yNode]);
          }
        }
      }, 'local');
      return newId;
    },
    [user.name]
  );

  const addChildBlock = useCallback(
    (parentBlockId: string, type: ASTNodeType = 'list'): string => {
      const ydoc = ydocRef.current;
      const newId = uuidv4();
      if (!ydoc) return newId;

      const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const yMeta = ydoc.getMap<unknown>('meta');
    const undoManager = new Y.UndoManager([yBlocks, yMeta], {
      captureTimeout: 400,
      trackedOrigins: new Set(['local']),
    });
    const syncUndoFlags = () => {
      setCanUndo(undoManager.undoStack.length > 0);
      setCanRedo(undoManager.redoStack.length > 0);
    };
    undoManager.on('stack-item-added', syncUndoFlags);
    undoManager.on('stack-item-popped', syncUndoFlags);
    undoManager.on('stack-cleared', syncUndoFlags);
    undoManagerRef.current = undoManager;
    setCanUndo(false);
    setCanRedo(false);
      const found = findYNodeById(yBlocks, parentBlockId);
      if (!found) return newId;

      ydoc.transact(() => {
        let yChildren = found.node.get('children');
        if (!(yChildren instanceof Y.Array)) {
          yChildren = new Y.Array<Y.Map<unknown>>();
          found.node.set('children', yChildren);
        }
        (yChildren as Y.Array<Y.Map<unknown>>).push([
          createYBlock(newId, type, '', user.name, { listType: 'check', checked: false }),
        ]);
      }, 'local');
      return newId;
    },
    [user.name]
  );

  const deleteBlock = useCallback((blockId: string) => {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const found = findYNodeById(yBlocks, blockId);
    if (!found) return;

    ydoc.transact(() => {
      found.parent.delete(found.index, 1);
    }, 'local');
  }, []);

  const moveBlock = useCallback((blockId: string, direction: 'up' | 'down') => {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    const yBlocks = ydoc.getArray<Y.Map<unknown>>('blocks');
    const found = findYNodeById(yBlocks, blockId);
    if (!found) return;

    const targetIndex = direction === 'up' ? found.index - 1 : found.index + 1;
    if (targetIndex < 0 || targetIndex >= found.parent.length) return;

    ydoc.transact(() => {
      const cloned = yMapToASTNode(found.node, targetIndex);
      const yClone = createYBlock(cloned.id, cloned.type, cloned.content, cloned.updatedBy || user.name, cloned.props);
      found.parent.delete(found.index, 1);
      found.parent.insert(targetIndex, [yClone]);
    }, 'local');
  }, [user.name]);

  const acquireLock = useCallback(
    (blockId: string) => {
      if (!docId || !socketRef.current) return;
      socketRef.current.emit('block-lock', { docId, blockId });
    },
    [docId]
  );

  const releaseLock = useCallback(
    (blockId: string) => {
      if (!docId || !socketRef.current) return;
      socketRef.current.emit('block-unlock', { docId, blockId });
    },
    [docId]
  );

  const updateCursor = useCallback(
    (activeBlockId: string | null, cursorOffset = 0, selectionEnd = 0) => {
      if (!docId || !socketRef.current) return;
      socketRef.current.emit('presence-cursor', {
        docId,
        activeBlockId,
        cursorOffset,
        selectionEnd,
      });
    },
    [docId]
  );

  const undo = useCallback(() => {
    undoManagerRef.current?.undo();
  }, []);

  const redo = useCallback(() => {
    undoManagerRef.current?.redo();
  }, []);

  return {
    title,
    icon,
    blocks,
    connected,
    synced,
    presence,
    locks,
    mySocketId,
    lastNetworkDeltaAt,
    recentDeltaIds,
    canUndo,
    canRedo,
    undo,
    redo,
    updateTitle,
    updateBlockContent,
    updateBlockProps,
    changeBlockType,
    insertBlockAfter,
    addChildBlock,
    deleteBlock,
    moveBlock,
    acquireLock,
    releaseLock,
    updateCursor,
  };
}

// CRDT Sync: Y.Doc binary updates broadcast via Socket.IO room.

// Presence & Awareness: syncs active collaborator cursors and block edit locks in real time.
