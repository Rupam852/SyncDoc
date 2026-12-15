import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  AlertCircle,
  CheckSquare,
  Code2,
  Eye,
  FileText,
  Heading2,
  Info,
  Lock,
  Mail,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  PanelRight,
  Plus,
  Presentation,
  Quote,
  Share2,
  Sun,
  Wifi,
  WifiOff,
  Workflow,
} from 'lucide-react';
import { ASTNode, ASTNodeProps, ASTNodeType, CollaboratorIdentity, DocumentSummary } from '@/types/ast';
import { useSyncDoc } from '@/hooks/useSyncDoc';
import { DocumentSidebar } from '@/components/DocumentSidebar';
import { ActiveFormats, DocsToolbar, InlineFormatType } from '@/components/DocsToolbar';
import { BlockItem } from '@/components/BlockItem';
import { richElementToMarkdown } from '@/lib/richFormat';
import { ASTInspectorDrawer } from '@/components/ASTInspectorDrawer';
import { SignOutDialog } from '@/components/SignOutDialog';
import { DeleteDocDialog } from '@/components/DeleteDocDialog';
import { SignInOverlay } from '@/components/SignInOverlay';
import { DesktopOnlyGate } from '@/components/DesktopOnlyGate';
import { ShareModal } from '@/components/ShareModal';
import { JoinShareModal } from '@/components/JoinShareModal';
import { PresentationModal } from '@/components/PresentationModal';
import { EditorCanvasSkeleton, WorkspaceSkeleton } from '@/components/WorkspaceSkeleton';
import { LandingPage } from '@/pages/LandingPage';
import { AuthPage } from '@/pages/AuthPage';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const API_BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'syncdoc_token';
const THEME_KEY = 'syncdoc_theme';

type ViewMode = 'landing' | 'login' | 'signup' | 'workspace';

function Workspace({
  identity,
  darkMode,
  onToggleDarkMode,
  onLogout,
}: {
  identity: CollaboratorIdentity;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<DocumentSummary | null>(null);
  const [shareModalDoc, setShareModalDoc] = useState<DocumentSummary | null>(null);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [accessNotice, setAccessNotice] = useState<string | null>(null);
  const [collaboratorsMenuOpen, setCollaboratorsMenuOpen] = useState(false);
  const collaboratorsMenuRef = useRef<HTMLDivElement | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const activeEditorRef = useRef<HTMLElement | null>(null);
  const savedLinkRangeRef = useRef<Range | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    bold: false,
    italic: false,
    strikeThrough: false,
    code: false,
    link: false,
  });
  const [pageMode, setPageMode] = useState<'pages' | 'pageless'>('pages');
  const [zenMode, setZenMode] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [switchingDoc, setSwitchingDoc] = useState(false);
  const switchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!collaboratorsMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (collaboratorsMenuRef.current && !collaboratorsMenuRef.current.contains(e.target as Node)) {
        setCollaboratorsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCollaboratorsMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [collaboratorsMenuOpen]);

  const handleSelectDoc = useCallback(
    (nextId: string) => {
      if (nextId === activeDocId) return;
      if (switchTimerRef.current) {
        window.clearTimeout(switchTimerRef.current);
      }
      setSwitchingDoc(true);
      setActiveDocId(nextId);
      switchTimerRef.current = window.setTimeout(() => {
        setSwitchingDoc(false);
        switchTimerRef.current = null;
      }, 450);
    },
    [activeDocId]
  );

  const getAuthHeaders = useCallback((): Record<string, string> => {
    const token = localStorage.getItem(TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoadingDocs(true);
      const res = await fetch(`${API_BASE}/api/documents`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error('Failed to load documents');
      const data = (await res.json()) as { documents: DocumentSummary[] };
      setDocuments(data.documents);
      if (data.documents.length > 0) {
        setActiveDocId((prev) => prev || data.documents[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDocs(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  // Background user-room socket so sidebar refreshes live even when idle or viewing another doc
  useEffect(() => {
    const wsUrl = import.meta.env.VITE_WS_URL || '';
    const userSock = io(wsUrl || undefined, { transports: ['websocket', 'polling'] });
    userSock.on('connect', () => {
      userSock.emit('register-user', { userId: identity.id });
    });
    userSock.on('documents-changed', () => {
      void fetchDocuments();
    });
    return () => {
      userSock.disconnect();
    };
  }, [identity.id, fetchDocuments]);

  const handleCreateDoc = async (docTitle: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          title: docTitle,
          icon: '📄',
          createdBy: identity.name,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { document: DocumentSummary };
      await fetchDocuments();
      setActiveDocId(data.document._id);
    } catch (err) {
      console.error('Create doc failed:', err);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (!res.ok) return;
      setDocuments((prev) => {
        const next = prev.filter((d) => d._id !== id);
        if (activeDocId === id) {
          setActiveDocId(next[0]?._id || null);
        }
        return next;
      });
    } catch (err) {
      console.error('Delete doc failed:', err);
    }
  };

  const activeDoc = documents.find((d) => d._id === activeDocId) || null;
  const myRole = activeDoc?.myRole || 'owner';
  const isOwner = myRole === 'owner' || activeDoc?.ownerId === identity.id;
  const isReadOnly = myRole === 'read';
  const isPausedPrivate = Boolean(
    activeDoc && !isOwner && activeDoc.ownerId && !activeDoc.isSharingEnabled
  );

  const {
    title,
    blocks,
    connected,
    synced,
    presence,
    locks,
    mySocketId,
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
  } = useSyncDoc(activeDocId, identity, {
    onAccessUpdated: (updatedDocId, nextRole) => {
      setDocuments((prev) =>
        prev.map((d) => (d._id === updatedDocId ? { ...d, myRole: nextRole } : d))
      );
      setAccessNotice(
        `Your access on this document was updated to "${
          nextRole === 'read' ? 'Read Only' : nextRole === 'write' ? 'Read & Write' : 'Full Access'
        }".`
      );
      setTimeout(() => setAccessNotice(null), 4500);
    },
    onAccessRevoked: (revokedDocId, reason) => {
      setDocuments((prev) => {
        const next = prev.filter((d) => d._id !== revokedDocId);
        if (activeDocId === revokedDocId) {
          setActiveDocId(next[0]?._id || null);
        }
        return next;
      });
      setAccessNotice(reason || 'Your access to this document was revoked.');
      setTimeout(() => setAccessNotice(null), 5000);
    },
    onSharingPaused: (pausedDocId, ownerName) => {
      setDocuments((prev) =>
        prev.map((d) => (d._id === pausedDocId ? { ...d, isSharingEnabled: false } : d))
      );
      if (pausedDocId === activeDocId) {
        setAccessNotice(`Sharing was turned OFF by ${ownerName}.`);
        setTimeout(() => setAccessNotice(null), 4500);
      }
    },
    onSharingResumed: (resumedDocId) => {
      setDocuments((prev) =>
        prev.map((d) => (d._id === resumedDocId ? { ...d, isSharingEnabled: true } : d))
      );
      void fetchDocuments();
    },
    onDocumentsChanged: () => {
      void fetchDocuments();
    },
  });

  // Keep sidebar title in sync with live Yjs document title
  useEffect(() => {
    if (!activeDocId || !synced) return;
    const displayTitle = title.trim() || 'Untitled Document';
    setDocuments((prev) =>
      prev.map((d) => (d._id === activeDocId && d.title !== displayTitle ? { ...d, title: displayTitle } : d))
    );
  }, [activeDocId, synced, title]);

  const handleRenameDoc = async (id: string, nextTitle: string) => {
    const clean = nextTitle.trim() || 'Untitled Document';
    if (id === activeDocId) {
      updateTitle(clean);
    }
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ title: clean }),
      });
      if (!res.ok) return;
      setDocuments((prev) => prev.map((d) => (d._id === id ? { ...d, title: clean } : d)));
    } catch (err) {
      console.error('Rename failed:', err);
    }
  };

  const syncActiveFormats = useCallback(() => {
    const el = activeEditorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      setActiveFormats({ bold: false, italic: false, strikeThrough: false, code: false, link: false });
      return;
    }

    let inCode = false;
    let inLink = false;
    let node: Node | null = sel.anchorNode;
    while (node && node !== el) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = (node as HTMLElement).tagName.toUpperCase();
        if (tag === 'CODE') inCode = true;
        if (tag === 'A') inLink = true;
      }
      node = node.parentNode;
    }

    setActiveFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      strikeThrough: document.queryCommandState('strikeThrough'),
      code: inCode,
      link: inLink,
    });
  }, []);

  useEffect(() => {
    const onSel = () => syncActiveFormats();
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [syncActiveFormats]);

  useEffect(() => {
    setActiveBlockId(null);
    activeEditorRef.current = null;
    setActiveFormats({ bold: false, italic: false, strikeThrough: false, code: false, link: false });
  }, [activeDocId]);

  // Bind Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z inside the document editor to Yjs UndoManager
  useEffect(() => {
    if (!activeDocId || isReadOnly || isPausedPrivate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeDocId, isReadOnly, isPausedPrivate, undo, redo]);
  const handleFocusBlock = useCallback(
    (blockId: string, editorEl?: HTMLElement | null) => {
      setActiveBlockId(blockId);
      if (editorEl) {
        activeEditorRef.current = editorEl;
      }
      acquireLock(blockId);
      updateCursor(blockId, 0, 0);
      requestAnimationFrame(syncActiveFormats);
    },
    [acquireLock, updateCursor, syncActiveFormats]
  );

  const handleBlurBlock = useCallback(
    (blockId: string) => {
      releaseLock(blockId);
      updateCursor(null, 0, 0);
    },
    [releaseLock, updateCursor]
  );

  const findBlockById = useCallback((list: ASTNode[], id: string | null): ASTNode | null => {
    if (!id) return null;
    for (const b of list) {
      if (b.id === id) return b;
      if (b.children?.length) {
        const found = findBlockById(b.children, id);
        if (found) return found;
      }
    }
    return null;
  }, []);

  const activeBlock = useMemo(
    () => findBlockById(blocks, activeBlockId),
    [blocks, activeBlockId, findBlockById]
  );

  const { wordCount, charCount } = useMemo(() => {
    let text = '';
    const collect = (list: ASTNode[]) => {
      for (const b of list) {
        if (b.content) text += ` ${b.content}`;
        if (b.children?.length) collect(b.children);
      }
    };
    collect(blocks);
    const trimmed = text.trim();
    return {
      wordCount: trimmed ? trimmed.split(/\s+/).length : 0,
      charCount: trimmed.length,
    };
  }, [blocks]);

  const handleApplyFormat = useCallback(
    (format: InlineFormatType) => {
      if (!activeBlock || isReadOnly || activeBlock.type === 'code') return;
      const el =
        activeEditorRef.current ||
        document.querySelector<HTMLElement>(`[data-block-id="${activeBlock.id}"]`);
      if (!el) return;

      if (el instanceof HTMLTextAreaElement) {
        const markerMap: Record<InlineFormatType, [string, string, string]> = {
          bold: ['**', '**', 'bold'],
          italic: ['*', '*', 'italic'],
          strikeThrough: ['~~', '~~', 'strike'],
          code: ['`', '`', 'code'],
          link: ['[', '](https://example.com)', 'link'],
        };
        const [pre, suf, ph] = markerMap[format];
        const content = activeBlock.content || '';
        const start = el.selectionStart || 0;
        const end = el.selectionEnd || 0;
        const selected = content.slice(start, end) || ph;
        updateBlockContent(activeBlock.id, `${content.slice(0, start)}${pre}${selected}${suf}${content.slice(end)}`);
        return;
      }

      if (document.activeElement !== el) {
        el.focus();
      }

      if (format === 'bold' || format === 'italic' || format === 'strikeThrough') {
        document.execCommand(format, false);
        updateBlockContent(activeBlock.id, richElementToMarkdown(el));
        syncActiveFormats();
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return;
      const range = sel.getRangeAt(0);
      const selectedText = range.toString() || (format === 'code' ? 'code' : 'link text');

      if (format === 'code') {
        const codeEl = document.createElement('code');
        codeEl.className = 'rounded bg-muted px-1.5 py-0.5 font-mono text-[0.88em] text-primary';
        codeEl.textContent = selectedText;
        range.deleteContents();
        range.insertNode(codeEl);
        const space = document.createTextNode(' ');
        codeEl.after(space);
        range.setStartAfter(space);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        updateBlockContent(activeBlock.id, richElementToMarkdown(el));
        return;
      }
    },
    [activeBlock, isReadOnly, updateBlockContent]
  );

  const handlePrepareLink = useCallback((): string => {
    const el = activeEditorRef.current;
    const sel = window.getSelection();
    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0).cloneRange();
      savedLinkRangeRef.current = range;
      return range.toString();
    }
    savedLinkRangeRef.current = null;
    return '';
  }, []);

  const handleCommitLink = useCallback(
    (url: string, label: string) => {
      if (!activeBlock || isReadOnly) return;
      const el =
        activeEditorRef.current ||
        document.querySelector<HTMLElement>(`[data-block-id="${activeBlock.id}"]`);
      if (!el) return;

      if (el instanceof HTMLTextAreaElement) {
        const content = activeBlock.content || '';
        const start = el.selectionStart || 0;
        const end = el.selectionEnd || 0;
        updateBlockContent(
          activeBlock.id,
          `${content.slice(0, start)}[${label}](${url})${content.slice(end)}`
        );
        return;
      }

      el.focus();
      const sel = window.getSelection();
      const range = savedLinkRangeRef.current;
      const aEl = document.createElement('a');
      aEl.href = url;
      aEl.target = '_blank';
      aEl.rel = 'noopener noreferrer';
      aEl.className = 'text-primary underline underline-offset-2';
      aEl.textContent = label;

      if (range && el.contains(range.startContainer)) {
        range.deleteContents();
        range.insertNode(aEl);
        const space = document.createTextNode(' ');
        aEl.after(space);
        range.setStartAfter(space);
        range.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(range);
      } else {
        el.appendChild(aEl);
        el.appendChild(document.createTextNode(' '));
      }
      savedLinkRangeRef.current = null;
      updateBlockContent(activeBlock.id, richElementToMarkdown(el));
    },
    [activeBlock, isReadOnly, updateBlockContent]
  );

  const handleInsertAfter = useCallback(
    (afterBlockId: string, type: ASTNodeType, props?: Partial<ASTNodeProps>) => {
      const newId = insertBlockAfter(afterBlockId, type, props);
      setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-block-id="${newId}"]`);
        el?.focus();
      }, 30);
    },
    [insertBlockAfter]
  );

  const handleDeleteBlock = useCallback(
    (blockId: string) => {
      const idx = blocks.findIndex((b) => b.id === blockId);
      const prevBlockId = idx > 0 ? blocks[idx - 1].id : null;
      deleteBlock(blockId);
      if (prevBlockId) {
        setTimeout(() => {
          const el = document.querySelector<HTMLElement>(`[data-block-id="${prevBlockId}"]`);
          if (!el) return;
          el.focus();
          if (el.isContentEditable) {
            const range = document.createRange();
            range.selectNodeContents(el);
            range.collapse(false);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
          }
        }, 25);
      }
    },
    [blocks, deleteBlock]
  );

  const handleTogglePin = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}/pin`, {
        method: 'PATCH',
        headers: { ...getAuthHeaders() },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { isPinned: boolean };
      setDocuments((prev) => {
        const updated = prev.map((d) => (d._id === id ? { ...d, isPinned: data.isPinned } : d));
        return [...updated].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
      });
    } catch (err) {
      console.error('Toggle pin failed:', err);
    }
  };

  const handleChangeIcon = async (id: string, nextIcon: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ icon: nextIcon }),
      });
      if (!res.ok) return;
      setDocuments((prev) => prev.map((d) => (d._id === id ? { ...d, icon: nextIcon } : d)));
    } catch (err) {
      console.error('Icon update failed:', err);
    }
  };

  const handleDownloadDoc = async (doc: DocumentSummary, format: 'doc' | 'pdf' | 'html') => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${doc._id}/export/${format}`, {
        headers: { ...getAuthHeaders() },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.slug || 'syncdoc'}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const handleQuickInsert = (type: ASTNodeType, props?: ASTNodeProps) => {
    const lastBlockId = blocks.length > 0 ? blocks[blocks.length - 1].id : null;
    const newId = insertBlockAfter(lastBlockId, type, props);
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-block-id="${newId}"]`);
      el?.focus();
    }, 30);
  };

  const handlePaperAreaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isReadOnly) return;
    if (e.target !== e.currentTarget) return;
    const lastBlock = blocks.length > 0 ? blocks[blocks.length - 1] : null;
    if (lastBlock && lastBlock.type === 'paragraph' && !lastBlock.content.trim()) {
      const el = document.querySelector<HTMLElement>(`[data-block-id="${lastBlock.id}"]`);
      el?.focus();
      return;
    }
    const newId = insertBlockAfter(lastBlock?.id || null, 'paragraph');
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-block-id="${newId}"]`);
      el?.focus();
    }, 30);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden text-foreground">
      {/* Left Document Browser (hidden in Zen Mode) */}
      {sidebarOpen && !zenMode && (
        <DocumentSidebar
          documents={documents}
          activeDocId={activeDocId}
          loading={loadingDocs}
          identity={identity}
          onSelectDoc={handleSelectDoc}
          onCreateDoc={handleCreateDoc}
          onDeleteDoc={(id) => {
            const target = documents.find((d) => d._id === id) || null;
            setDeleteConfirmDoc(target);
          }}
          onRenameDoc={handleRenameDoc}
          onTogglePin={handleTogglePin}
          onChangeIcon={handleChangeIcon}
          onDownloadDoc={handleDownloadDoc}
          onOpenShareModal={(doc) => setShareModalDoc(doc)}
          onOpenJoinModal={() => setJoinModalOpen(true)}
          onLogout={() => setSignOutConfirmOpen(true)}
        />
      )}

      {/* Center Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border glass-surface px-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle sidebar"
            >
              <Menu className="h-4 w-4" />
            </Button>

            {connected ? (
              <Badge variant="success">
                <Wifi className="h-3 w-3" />
                {synced ? 'CRDT Live' : 'Syncing...'}
              </Badge>
            ) : (
              <Badge variant="warning">
                <WifiOff className="h-3 w-3" />
                Offline
              </Badge>
            )}

            <span className="hidden md:inline text-xs text-muted-foreground">
              {blocks.length} root AST {blocks.length === 1 ? 'block' : 'blocks'}
            </span>

            {isReadOnly && (
              <Badge variant="secondary" className="text-[11px]">
                <Eye className="h-3 w-3" />
                Read Only
              </Badge>
            )}
          </div>

          {/* Collaborator Avatars + Toolbar */}
          <div className="flex items-center gap-2">
            {activeDoc && isOwner && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShareModalDoc(activeDoc)}
                className="h-8 rounded-lg bg-card/70 text-xs"
              >
                <Share2 className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">Share</span>
              </Button>
            )}
            <div ref={collaboratorsMenuRef} className="relative hidden sm:flex items-center mr-2">
              <div className="flex items-center -space-x-1.5">
                {presence.slice(0, 3).map((u) =>
                  u.avatarUrl ? (
                    <button
                      key={u.socketId}
                      type="button"
                      onClick={() => setCollaboratorsMenuOpen((v) => !v)}
                      title={`${u.userName}${u.activeBlockId ? ' (editing)' : ''}`}
                      className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 transition-transform hover:scale-105 hover:z-10"
                    >
                      <img
                        src={u.avatarUrl}
                        alt={u.userName}
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 rounded-full border-2 border-card object-cover shadow-xs"
                      />
                    </button>
                  ) : (
                    <button
                      key={u.socketId}
                      type="button"
                      onClick={() => setCollaboratorsMenuOpen((v) => !v)}
                      title={`${u.userName}${u.activeBlockId ? ' (editing)' : ''}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card text-[11px] font-semibold text-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 transition-transform hover:scale-105 hover:z-10"
                      style={{ backgroundColor: u.color }}
                    >
                      {u.userName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </button>
                  )
                )}
                {presence.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setCollaboratorsMenuOpen((v) => !v)}
                    title={`View all ${presence.length} active collaborators`}
                    className="flex h-7 min-w-7 items-center justify-center gap-0.5 rounded-full border-2 border-card bg-muted/95 px-1.5 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-sm transition-all hover:bg-primary hover:text-primary-foreground hover:z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                  >
                    <Plus className="h-2.5 w-2.5 stroke-[2.5]" />
                    <span>{presence.length - 3}</span>
                  </button>
                )}
              </div>

              {collaboratorsMenuOpen && presence.length > 0 && (
                <div className="absolute right-0 top-10 z-50 w-64 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Active Now
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                      {presence.length} online
                    </span>
                  </div>
                  <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-0.5">
                    {presence.map((u) => (
                      <div
                        key={u.socketId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-background/50 px-2.5 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative shrink-0">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.userName}
                                referrerPolicy="no-referrer"
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                style={{ backgroundColor: u.color }}
                              >
                                {u.userName
                                  .split(' ')
                                  .map((n) => n[0])
                                  .join('')
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </span>
                            )}
                            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-card bg-emerald-500" />
                          </div>
                          <span className="truncate font-medium text-foreground">{u.userName}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                            u.activeBlockId
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-muted/80 text-muted-foreground'
                          }`}
                        >
                          {u.activeBlockId ? 'Editing' : 'Idle'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {activeDoc && !isPausedPrivate && (
              <>
                <Button
                  variant={zenMode ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setZenMode((v) => !v)}
                  title={zenMode ? 'Exit Zen Focus Mode' : 'Zen Focus Mode'}
                  className="h-8 rounded-lg text-xs"
                >
                  {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span className="hidden lg:inline">{zenMode ? 'Exit Zen' : 'Zen'}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPresentOpen(true)}
                  title="Present document as slides"
                  className="h-8 rounded-lg text-xs"
                >
                  <Presentation className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden lg:inline">Present</span>
                </Button>
              </>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleDarkMode}
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Button
              variant={inspectorOpen ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setInspectorOpen((v) => !v)}
            >
              <PanelRight className="h-4 w-4" />
              <span className="hidden sm:inline">Inspector</span>
            </Button>
          </div>
        </header>

        {/* Google Docs-style Formatting Toolbar */}
        {activeDocId && !isPausedPrivate && (
          <DocsToolbar
            activeBlock={activeBlock}
            activeFormats={activeFormats}
            readOnly={isReadOnly}
            canUndo={canUndo}
            canRedo={canRedo}
            pageMode={pageMode}
            wordCount={wordCount}
            onUndo={undo}
            onRedo={redo}
            onChangeBlockStyle={(type, props) => {
              if (!activeBlock) return;
              changeBlockType(activeBlock.id, type);
              if (props) updateBlockProps(activeBlock.id, props);
              requestAnimationFrame(() => {
                const el = document.querySelector<HTMLElement>(`[data-block-id="${activeBlock.id}"]`);
                el?.focus();
              });
            }}
            onApplyFormat={handleApplyFormat}
            onPrepareLink={handlePrepareLink}
            onCommitLink={handleCommitLink}
            onAlignBlock={(align) => {
              if (!activeBlock) return;
              updateBlockProps(activeBlock.id, { align });
            }}
            onInsertBlock={handleQuickInsert}
            onTogglePageMode={() => setPageMode((m) => (m === 'pages' ? 'pageless' : 'pages'))}
          />
        )}

        {/* Live Access Notification Banner */}
        {accessNotice && (
          <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{accessNotice}</span>
          </div>
        )}

        {/* Main Scrollable Document Canvas */}
        <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
          {!activeDocId ? (
            loadingDocs ? (
              <EditorCanvasSkeleton />
            ) : (
              <div className="mx-auto mt-20 max-w-md text-center space-y-3">
                <div className="text-4xl">📄</div>
                <h2 className="text-lg font-semibold">No Document Selected</h2>
                <p className="text-sm text-muted-foreground">
                  Select a document from the sidebar or create a new one to start collaborating.
                </p>
              </div>
            )
          ) : isPausedPrivate && activeDoc ? (
            <div className="mx-auto mt-16 max-w-md rounded-2xl border border-border glass-surface p-8 text-center space-y-4 animate-glass-pop">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Lock className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold tracking-tight">Shared file is private</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  The owner has temporarily turned off sharing for{' '}
                  <strong className="text-foreground">"{activeDoc.title}"</strong>. Please contact
                  the file owner to request access.
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-background/40 p-3.5 text-xs space-y-1">
                <div className="font-semibold text-foreground">{activeDoc.createdBy}</div>
                {activeDoc.ownerEmail && (
                  <a
                    href={`mailto:${activeDoc.ownerEmail}`}
                    className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {activeDoc.ownerEmail}
                  </a>
                )}
              </div>
            </div>
          ) : switchingDoc || (!synced && blocks.length === 0) ? (
            <EditorCanvasSkeleton />
          ) : (
            <div
              key={activeDocId}
              onClick={handlePaperAreaClick}
              className={
                pageMode === 'pages'
                  ? 'mx-auto flex flex-col max-w-[816px] min-h-[920px] rounded-2xl border border-border/70 bg-card/90 px-6 py-8 sm:px-14 sm:py-12 shadow-xl backdrop-blur-md space-y-5 pb-12 animate-soft-fade cursor-text'
                  : 'mx-auto flex flex-col max-w-5xl min-h-[calc(100vh-12rem)] space-y-5 pb-16 animate-soft-fade cursor-text'
              }
            >
              {/* Document Title */}
              <div className="flex items-center gap-3.5 border-b border-border/70 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary text-lg shadow-xs">
                  {activeDoc?.icon && activeDoc.icon !== '📄' ? (
                    <span aria-hidden="true">{activeDoc.icon}</span>
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <input
                  type="text"
                  value={title}
                  readOnly={isReadOnly || myRole === 'write'}
                  onChange={(e) => updateTitle(e.target.value)}
                  placeholder="Untitled Document"
                  aria-label="Document title"
                  className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
                />
              </div>

              {/* AST Block List */}
              <div className="space-y-1.5">
                {(() => {
                  let orderedCounter = 0;
                  return blocks.map((block, idx) => {
                    const isOrdered = block.type === 'list' && block.props?.listType === 'ordered';
                    orderedCounter = isOrdered ? orderedCounter + 1 : 0;
                    return (
                      <BlockItem
                        key={block.id}
                        node={block}
                        index={idx}
                        orderedNumber={isOrdered ? orderedCounter : undefined}
                        totalSiblings={blocks.length}
                        mySocketId={mySocketId}
                        readOnly={isReadOnly}
                        locks={locks}
                        presence={presence}
                        recentDeltaIds={recentDeltaIds}
                        onUpdateContent={updateBlockContent}
                        onUpdateProps={updateBlockProps}
                        onChangeType={changeBlockType}
                        onInsertAfter={handleInsertAfter}
                        onAddChild={(parentId) => addChildBlock(parentId, 'list')}
                        onDelete={handleDeleteBlock}
                        onMove={moveBlock}
                        onFocusBlock={handleFocusBlock}
                        onBlurBlock={handleBlurBlock}
                        onCursorChange={updateCursor}
                      />
                    );
                  });
                })()}
              </div>

              {/* Clickable empty writing area (Google Docs click-anywhere-to-type) */}
              <div
                onClick={handlePaperAreaClick}
                className="flex-1 min-h-[180px] cursor-text"
              />

              {/* Quick Block Inserter Bar (hidden in Read-Only mode) */}
              {!isReadOnly && (
                <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border/80 bg-background/40 p-3">
                  <span className="text-xs font-medium text-muted-foreground mr-1">
                    Type <code className="rounded bg-muted px-1 py-0.5 text-[11px]">/</code> or insert:
                  </span>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('paragraph')}>
                    <Plus className="h-3.5 w-3.5" />
                    Paragraph
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('heading')}>
                    <Heading2 className="h-3.5 w-3.5" />
                    Heading
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('code')}>
                    <Code2 className="h-3.5 w-3.5" />
                    Code
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('list')}>
                    <CheckSquare className="h-3.5 w-3.5" />
                    List
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('blockquote')}>
                    <Quote className="h-3.5 w-3.5" />
                    Quote
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('callout')}>
                    <Info className="h-3.5 w-3.5" />
                    Callout
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleQuickInsert('diagram')}>
                    <Workflow className="h-3.5 w-3.5 text-emerald-500" />
                    Diagram
                  </Button>
                </div>
              )}

              {/* Google Docs-style Page Footer Stats */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
                <span>
                  {wordCount} words · {charCount} characters · {blocks.length} AST blocks
                </span>
                <span className="capitalize">{pageMode} layout · Yjs CRDT synced</span>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Right AST & Sync Inspector (hidden in Zen Mode or when file is paused/private) */}
      <ASTInspectorDrawer
        open={inspectorOpen && !zenMode && !isPausedPrivate}
        docId={activeDocId}
        loading={switchingDoc}
        blocks={blocks}
        presence={presence}
        locks={locks}
        onClose={() => setInspectorOpen(false)}
      />

      <PresentationModal
        open={presentOpen}
        title={title || activeDoc?.title || 'Untitled Document'}
        icon={activeDoc?.icon || '📄'}
        blocks={blocks}
        onClose={() => setPresentOpen(false)}
      />

      {/* Mobile Workspace Gate (< 768px) */}
      <DesktopOnlyGate
        userName={identity.name}
        onSignOut={() => setSignOutConfirmOpen(true)}
      />

      {/* Share & Access Control Modal */}
      <ShareModal
        open={Boolean(shareModalDoc)}
        doc={shareModalDoc ? documents.find((d) => d._id === shareModalDoc._id) || shareModalDoc : null}
        authHeaders={getAuthHeaders()}
        onClose={() => setShareModalDoc(null)}
        onUpdated={() => void fetchDocuments()}
      />

      {/* Join Shared File via Code Modal */}
      <JoinShareModal
        open={joinModalOpen}
        authHeaders={getAuthHeaders()}
        onClose={() => setJoinModalOpen(false)}
        onJoined={(joinedId) => {
          void fetchDocuments();
          setActiveDocId(joinedId);
        }}
      />

      {/* Centered Sign-Out Confirmation Dialog */}
      <SignOutDialog
        open={signOutConfirmOpen}
        userName={identity.name}
        onCancel={() => setSignOutConfirmOpen(false)}
        onConfirm={() => {
          setSignOutConfirmOpen(false);
          onLogout();
        }}
      />

      <DeleteDocDialog
        open={Boolean(deleteConfirmDoc)}
        docTitle={deleteConfirmDoc?.title || 'Untitled Document'}
        onCancel={() => setDeleteConfirmDoc(null)}
        onConfirm={() => {
          if (deleteConfirmDoc) {
            void handleDeleteDoc(deleteConfirmDoc._id);
          }
          setDeleteConfirmDoc(null);
        }}
      />
    </div>
  );
}

export function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem(THEME_KEY) === 'dark');
  const [view, setView] = useState<ViewMode>('landing');
  const [identity, setIdentity] = useState<CollaboratorIdentity | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [signingInUser, setSigningInUser] = useState<CollaboratorIdentity | null>(null);
  const [signingOutUser, setSigningOutUser] = useState<CollaboratorIdentity | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  // Prefetch Google OAuth Client ID so AuthPage renders immediately without config delay
  useEffect(() => {
    if (import.meta.env.VITE_GOOGLE_CLIENT_ID) return;
    try {
      if (sessionStorage.getItem('syncdoc_google_client_id')) return;
    } catch {}
    fetch(`${API_BASE}/api/auth/google/config`)
      .then((r) => r.json())
      .then((data: { enabled?: boolean; clientId?: string }) => {
        if (data.enabled && data.clientId) {
          try {
            sessionStorage.setItem('syncdoc_google_client_id', data.clientId);
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  // Restore session if JWT exists in localStorage
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Session expired');
        const data = (await res.json()) as { user: CollaboratorIdentity };
        setIdentity(data.user);
        setView('workspace');
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const handleAuthSuccess = (user: CollaboratorIdentity, token: string) => {
    localStorage.setItem(TOKEN_KEY, token);
    setSigningInUser(user);
    setTimeout(() => {
      setIdentity(user);
      setSigningInUser(null);
      setView('workspace');
    }, 850);
  };

  const handleLogout = () => {
    const current = identity;
    localStorage.removeItem(TOKEN_KEY);
    if (!current) {
      setIdentity(null);
      setView('landing');
      return;
    }
    setSigningOutUser(current);
    setTimeout(() => {
      setSigningOutUser(null);
      setIdentity(null);
      setView('landing');
    }, 850);
  };

  if (checkingAuth) {
    return <WorkspaceSkeleton />;
  }

  if (signingInUser) {
    return <SignInOverlay user={signingInUser} mode="signin" />;
  }

  if (signingOutUser) {
    return <SignInOverlay user={signingOutUser} mode="signout" />;
  }

  if (view === 'workspace' && identity) {
    return (
      <Workspace
        identity={identity}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onLogout={handleLogout}
      />
    );
  }

  if (view === 'login' || view === 'signup') {
    return (
      <AuthPage
        initialMode={view}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onBackHome={() => setView('landing')}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <LandingPage
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      onNavigateAuth={(mode) => setView(mode)}
    />
  );
}

export default App;
