import { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Code2,
  FileText,
  Heading2,
  Info,
  Menu,
  Moon,
  PanelRight,
  Plus,
  Quote,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ASTNodeType, CollaboratorIdentity, DocumentSummary } from '@/types/ast';
import { useSyncDoc } from '@/hooks/useSyncDoc';
import { DocumentSidebar } from '@/components/DocumentSidebar';
import { BlockItem } from '@/components/BlockItem';
import { ASTInspectorDrawer } from '@/components/ASTInspectorDrawer';
import { SignOutDialog } from '@/components/SignOutDialog';
import { SignInOverlay } from '@/components/SignInOverlay';
import { DesktopOnlyGate } from '@/components/DesktopOnlyGate';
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

  const handleCreateDoc = async (docTitle: string, visibility: 'private' | 'shared') => {
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          title: docTitle,
          icon: '📄',
          createdBy: identity.name,
          visibility,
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

  const handleToggleVisibility = async (id: string, nextVisibility: 'private' | 'shared') => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      if (!res.ok) return;
      await fetchDocuments();
    } catch (err) {
      console.error('Toggle visibility failed:', err);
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

  const {
    title,
    icon,
    blocks,
    connected,
    synced,
    presence,
    locks,
    mySocketId,
    recentDeltaIds,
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
  } = useSyncDoc(activeDocId, identity);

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

  const handleFocusBlock = useCallback(
    (blockId: string) => {
      acquireLock(blockId);
      updateCursor(blockId, 0, 0);
    },
    [acquireLock, updateCursor]
  );

  const handleBlurBlock = useCallback(
    (blockId: string) => {
      releaseLock(blockId);
      updateCursor(null, 0, 0);
    },
    [releaseLock, updateCursor]
  );

  const handleQuickInsert = (type: ASTNodeType) => {
    const lastBlockId = blocks.length > 0 ? blocks[blocks.length - 1].id : null;
    insertBlockAfter(lastBlockId, type);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden text-foreground">
      {/* Left Document Browser */}
      {sidebarOpen && (
        <DocumentSidebar
          documents={documents}
          activeDocId={activeDocId}
          loading={loadingDocs}
          identity={identity}
          onSelectDoc={setActiveDocId}
          onCreateDoc={handleCreateDoc}
          onDeleteDoc={handleDeleteDoc}
          onRenameDoc={handleRenameDoc}
          onToggleVisibility={handleToggleVisibility}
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
          </div>

          {/* Collaborator Avatars + Toolbar */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center -space-x-1.5 mr-2">
              {presence.slice(0, 5).map((u) =>
                u.avatarUrl ? (
                  <img
                    key={u.socketId}
                    src={u.avatarUrl}
                    alt={u.userName}
                    referrerPolicy="no-referrer"
                    title={`${u.userName}${u.activeBlockId ? ' (editing)' : ''}`}
                    className="h-7 w-7 rounded-full border-2 border-card object-cover shadow-xs"
                  />
                ) : (
                  <div
                    key={u.socketId}
                    title={`${u.userName}${u.activeBlockId ? ' (editing)' : ''}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card text-[11px] font-semibold text-white shadow-xs"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.userName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )
              )}
            </div>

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
          ) : !synced && blocks.length === 0 ? (
            <EditorCanvasSkeleton />
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 pb-24">
              {/* Document Title */}
              <div className="flex items-center gap-3.5 border-b border-border pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-xs">
                  <FileText className="h-5 w-5" />
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => updateTitle(e.target.value)}
                  placeholder="Untitled Document"
                  aria-label="Document title"
                  className="w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
                />
              </div>

              {/* AST Block List */}
              <div className="space-y-2.5">
                {blocks.map((block, idx) => (
                  <BlockItem
                    key={block.id}
                    node={block}
                    index={idx}
                    totalSiblings={blocks.length}
                    mySocketId={mySocketId}
                    locks={locks}
                    presence={presence}
                    recentDeltaIds={recentDeltaIds}
                    onUpdateContent={updateBlockContent}
                    onUpdateProps={updateBlockProps}
                    onChangeType={changeBlockType}
                    onInsertAfter={insertBlockAfter}
                    onAddChild={(parentId) => addChildBlock(parentId, 'list')}
                    onDelete={deleteBlock}
                    onMove={moveBlock}
                    onFocusBlock={handleFocusBlock}
                    onBlurBlock={handleBlurBlock}
                    onCursorChange={updateCursor}
                  />
                ))}
              </div>

              {/* Quick Block Inserter Bar */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border bg-card/50 p-3">
                <span className="text-xs font-medium text-muted-foreground mr-1">Insert block:</span>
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
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Right AST & Sync Inspector */}
      <ASTInspectorDrawer
        open={inspectorOpen}
        docId={activeDocId}
        blocks={blocks}
        presence={presence}
        locks={locks}
        onClose={() => setInspectorOpen(false)}
      />

      {/* Mobile Workspace Gate (< 768px) */}
      <DesktopOnlyGate
        userName={identity.name}
        onSignOut={() => setSignOutConfirmOpen(true)}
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
