import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Code2,
  Database,
  ExternalLink,
  FileDown,
  GitBranch,
  Layers,
  Lock,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SyncDocLogo } from '@/components/SyncDocLogo';
import { LegalDialog, LegalTab } from '@/components/LegalDialog';

interface LandingPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigateAuth: (mode: 'login' | 'signup') => void;
}

const GITHUB_REPO_URL = 'https://github.com/Rupam852/SyncDoc';

const FEATURES = [
  {
    icon: <GitBranch className="h-5 w-5 text-primary" />,
    title: 'Structural AST Engine',
    description:
      'Every document is modeled as a validated Abstract Syntax Tree (headings, paragraphs, code, checklists, nested children) with Mongoose pre-save integrity hooks.',
  },
  {
    icon: <Zap className="h-5 w-5 text-primary" />,
    title: 'Yjs CRDT Synchronization',
    description:
      'Concurrent edits across multiple collaborators merge mathematically via Y.Array & Y.Text binary deltas over Socket.io—zero overwrites, zero data loss.',
  },
  {
    icon: <Lock className="h-5 w-5 text-primary" />,
    title: 'Live Presence & Block Locks',
    description:
      'See who is actively editing each block with real-time cursor offsets, color-coded collaborator pills, and soft operational block locks.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-primary" />,
    title: 'DOMPurify & PDF Export',
    description:
      'Strict server-side DOMPurify sanitization strips XSS payloads before persistence, delivering clean standalone HTML and PDF exports.',
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Block UI → AST',
    detail: 'Granular React.memo blocks update individual AST nodes without full-editor rebuilds.',
    icon: <Layers className="h-4 w-4 text-primary" />,
  },
  {
    step: '02',
    title: 'Yjs CRDT Deltas',
    detail: 'Y.Array & Y.Text binary updates sync over Socket.io with 30s soft block locks.',
    icon: <Zap className="h-4 w-4 text-primary" />,
  },
  {
    step: '03',
    title: 'Mongoose Pre-Save',
    detail: 'Recursive validation enforces unique node IDs, max depth, and normalized order.',
    icon: <Database className="h-4 w-4 text-primary" />,
  },
  {
    step: '04',
    title: 'DOMPurify & PDF',
    detail: 'XSS payloads are stripped before generating safe HTML and PDFKit documents.',
    icon: <FileDown className="h-4 w-4 text-primary" />,
  },
];

const TEAM_MEMBERS = [
  {
    name: 'Rupam Bairagya',
    role: 'Frontend & UI Lead',
    module: 'rupam-frontend/',
    branch: 'rupam',
    color: '#4f46e5',
    summary: 'React TypeScript AST Block Editor, Glass Material 3 UI, Auth & Live Presence.',
  },
  {
    name: 'Anish Das',
    role: 'Backend & CRDT Lead',
    module: 'anish-backend/',
    branch: 'anish',
    color: '#0ea5e9',
    summary: 'Express REST APIs, Socket.io Room Engine, Yjs Sync & JWT Authentication.',
  },
  {
    name: 'Subhankari Mondal',
    role: 'Database & Schema Lead',
    module: 'subhankari-database/',
    branch: 'subhankari',
    color: '#10b981',
    summary: 'MongoDB Atlas, Hierarchical AST Mongoose Schemas & Pre-Save Integrity Hooks.',
  },
  {
    name: 'Mistu Naskar',
    role: 'Security, Export & QA Lead',
    module: 'mistu-security-qa/',
    branch: 'mistu',
    color: '#f59e0b',
    summary: 'DOMPurify XSS Sanitization, HTML/PDF Export Pipeline & 10-Client Stress Test.',
  },
];

const FAQS = [
  {
    q: 'How does SyncDoc prevent destructive merge overwrites?',
    a: 'Instead of syncing plain text blobs, SyncDoc maps each block to a Y.Map containing a Y.Text content field and Y.Array children. Concurrent edits in separate blocks or even inside the same paragraph merge mathematically via Yjs CRDT vector clocks.',
  },
  {
    q: 'What happens when two collaborators edit the same block?',
    a: 'SyncDoc acquires a soft 30-second operational lock when a user focuses a block, displaying a live badge ("Anish Das is editing") to others. Locks auto-release on blur or disconnect so documents never deadlock.',
  },
  {
    q: 'Can I create private documents just for myself?',
    a: 'Yes! After signing in with Email or Google, you can create either Shared documents for real-time team collaboration or Private documents restricted strictly to your account.',
  },
  {
    q: 'How are HTML and PDF exports protected against XSS?',
    a: 'Every AST node and HTML export runs through strict server-side DOMPurify + JSDOM sanitization, stripping <script> tags, inline event handlers (onerror, onclick), and dangerous URI schemes before saving or exporting.',
  },
];

export function LandingPage({
  darkMode,
  onToggleDarkMode,
  onNavigateAuth,
}: LandingPageProps) {
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('terms');
  const [previewTab, setPreviewTab] = useState<'crdt' | 'ast' | 'export'>('crdt');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openLegal = (tab: LegalTab) => {
    setLegalTab(tab);
    setLegalOpen(true);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToTop = () => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen overflow-x-hidden text-foreground flex flex-col scroll-smooth">
      {/* Floating Glass Material 3 Navbar */}
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <header className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl border border-border/80 glass-surface px-3.5 sm:px-5">
          <button
            type="button"
            onClick={scrollToTop}
            className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl cursor-pointer text-left"
          >
            <SyncDocLogo animated className="h-9 w-9" />
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight">SyncDoc</span>
              <span className="hidden sm:inline-block rounded-full border border-primary/20 bg-accent/80 px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                AST + CRDT
              </span>
            </div>
          </button>

          {/* Center Navigation Links (clean URL, no #hash) */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('architecture')}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('team')}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
            >
              Team
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
            >
              FAQ
            </button>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleDarkMode}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-xl border border-transparent hover:border-border/70"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateAuth('login')}
              className="hidden sm:inline-flex h-9 rounded-xl bg-card/60 px-3.5 text-xs font-semibold"
            >
              Sign In
            </Button>
            <Button
              size="sm"
              onClick={() => onNavigateAuth('signup')}
              className="h-9 rounded-xl px-3 sm:px-4 text-xs font-semibold shadow-xs"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden h-9 w-9 rounded-xl border border-transparent hover:border-border/70"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        {/* Mobile / Small-Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-border/80 bg-card/95 p-3 shadow-xl backdrop-blur-xl md:hidden animate-soft-fade space-y-2">
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'features', label: 'Features' },
                  { id: 'architecture', label: 'Architecture' },
                  { id: 'team', label: 'Team' },
                  { id: 'faq', label: 'FAQ' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="rounded-xl border border-border/60 bg-background/50 px-3 py-2.5 text-left text-xs font-semibold text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('login');
                }}
                className="h-9 rounded-xl text-xs font-semibold"
              >
                Sign In
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('signup');
                }}
                className="h-9 rounded-xl text-xs font-semibold"
              >
                Get Started
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:pt-20">
          <div className="grid gap-8 sm:gap-10 lg:gap-12 lg:grid-cols-2 lg:items-center">
            <div className="min-w-0 space-y-5 sm:space-y-6 animate-fade-up">
              <Badge variant="default" className="px-3 py-1 text-[11px] sm:text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Real-Time Collaborative Document Engine
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl leading-[1.15]">
                Edit structured documents together{' '}
                <span className="text-primary">without sync conflicts.</span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-muted-foreground leading-relaxed max-w-xl">
                SyncDoc replaces fragile plain-text merging with a hierarchical{' '}
                <strong className="font-semibold text-foreground">Abstract Syntax Tree</strong>{' '}
                and <strong className="font-semibold text-foreground">Yjs CRDTs</strong>. Type in a
                paragraph while teammates write code blocks below—with live presence, block locks,
                and XSS-safe HTML/PDF export.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Button
                  size="md"
                  className="h-11 w-full sm:w-auto px-6 text-sm rounded-xl justify-center"
                  onClick={() => onNavigateAuth('signup')}
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  className="h-11 w-full sm:w-auto px-6 text-sm rounded-xl bg-card/60 justify-center"
                  onClick={() => onNavigateAuth('login')}
                >
                  Sign In to Workspace
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-primary" />
                  10-Client Verified CRDT
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  DOMPurify Protected
                </span>
                <span className="flex items-center gap-1.5">
                  <FileDown className="h-3.5 w-3.5 text-primary" />
                  HTML & PDF Export
                </span>
              </div>
            </div>

            {/* Interactive Live Preview Card (Generic Users, No Member Names) */}
            <div
              id="preview"
              className="min-w-0 overflow-hidden rounded-2xl border border-border glass-surface p-4 sm:p-5 space-y-4 animate-fade-up"
              style={{ animationDelay: '100ms' }}
            >
              <div className="flex items-center justify-between border-b border-border/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-semibold">Live Workspace Preview</span>
                </div>
                <div className="flex items-center -space-x-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-indigo-600 text-[10px] font-bold text-white">
                    U1
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-sky-500 text-[10px] font-bold text-white">
                    U2
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-emerald-500 text-[10px] font-bold text-white">
                    U3
                  </span>
                </div>
              </div>

              {/* Interactive Mode Tabs */}
              <div className="grid grid-cols-3 rounded-xl bg-muted/70 p-1 text-[11px] sm:text-xs">
                {(
                  [
                    { id: 'crdt', label: 'CRDT Merge' },
                    { id: 'ast', label: 'AST Tree' },
                    { id: 'export', label: 'Safe Export' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    className={`rounded-lg py-1.5 font-medium transition-all cursor-pointer ${
                      previewTab === t.id
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {previewTab === 'crdt' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-primary/40 bg-primary/5 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-medium text-white">
                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                        User A · Paragraph Block
                      </span>
                      <Badge variant="success" className="text-[10px]">
                        CRDT synced
                      </Badge>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                      Concurrent edits inside individual AST nodes merge deterministically via Yjs
                      vector clocks without disrupting sibling blocks.
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-500/50 bg-amber-500/5 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="warning" className="text-[10px]">
                        <Lock className="h-3 w-3" />
                        User B is editing
                      </Badge>
                      <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                        <Code2 className="h-3 w-3" />
                        typescript
                      </span>
                    </div>
                    <pre className="rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200 overflow-x-auto">
                      {`Y.applyUpdate(room.ydoc, binaryDelta, socket.id);`}
                    </pre>
                  </div>
                </div>
              )}

              {previewTab === 'ast' && (
                <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto">
{`{
  "id": "node-9a4f",
  "type": "heading",
  "props": { "level": 1 },
  "content": "Product Architecture",
  "children": [
    { "id": "node-b21c", "type": "code", "props": { "language": "ts" } }
  ]
}`}
                </pre>
              )}

              {previewTab === 'export' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="success" className="text-[10px]">
                        <ShieldCheck className="h-3 w-3" />
                        DOMPurify Verified
                      </Badge>
                      <span className="font-mono text-[10px] text-muted-foreground">XSS Blocked</span>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {'<script>alert(1)</script>'} → <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Stripped before save & PDF</span>
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-border bg-card/70 p-2.5 text-center font-medium">
                      Clean HTML5 Export
                    </div>
                    <div className="rounded-xl border border-border bg-card/70 p-2.5 text-center font-medium">
                      A4 PDFKit Document
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t border-border/70 bg-muted/20 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Built for Real-Time Engineering Teams
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Designed with modular AST schemas, WebSocket CRDT synchronization, and strict
                sanitization pipelines.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, idx) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-border glass-surface p-5 space-y-3 transition-all hover:border-primary/40 hover:-translate-y-1 animate-fade-up"
                  style={{ animationDelay: `${120 + idx * 60}ms` }}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent">
                    {f.icon}
                  </div>
                  <h3 className="text-sm font-semibold">{f.title}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture Pipeline */}
        <section id="architecture" className="border-t border-border/70 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <Badge variant="secondary" className="text-[11px]">
                  How SyncDoc Works
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  End-to-End AST & CRDT Data Flow
                </h2>
              </div>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Explore Source on GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-border glass-surface p-5 space-y-3 transition-all hover:border-primary/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary">{s.step}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent">
                      {s.icon}
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{s.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Team & Repository Section */}
        <section id="team" className="border-t border-border/70 bg-muted/20 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <Badge variant="default" className="text-[11px]">
                  Infotact Solutions · Internship Team
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Meet the SyncDoc Engineering Team
                </h2>
                <p className="text-sm text-muted-foreground">
                  Modularly architected across 4 dedicated member folders and GitHub branches.
                </p>
              </div>

              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-border glass-surface px-4 py-2.5 text-xs font-semibold transition-all hover:border-primary/50 hover:-translate-y-0.5"
              >
                <GitBranch className="h-4 w-4 text-primary" />
                Rupam852/SyncDoc
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </a>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_MEMBERS.map((m) => (
                <div
                  key={m.name}
                  className="rounded-2xl border border-border glass-surface p-5 space-y-3 transition-all hover:border-primary/40 hover:-translate-y-1"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{m.name}</h3>
                      <p className="truncate text-[11px] text-primary font-medium">{m.role}</p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{m.summary}</p>
                  <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-muted-foreground">
                    <span className="rounded bg-muted px-2 py-0.5">{m.module}</span>
                    <span className="rounded bg-accent px-2 py-0.5 text-accent-foreground">
                      branch: {m.branch}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="border-t border-border/70 py-12 sm:py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <Badge variant="secondary" className="text-[11px]">
                Questions & Answers
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-3">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-border glass-surface px-5 py-4 transition-colors open:border-primary/40"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="pt-3 text-xs leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 glass-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-center sm:text-left text-xs text-muted-foreground">
          <div className="flex items-center gap-2.5">
            <SyncDocLogo className="h-6 w-6" />
            <span>SyncDoc · Infotact Solutions Internship Project</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground transition-colors"
            >
              GitHub Repo
            </a>
            <button
              type="button"
              onClick={() => openLegal('terms')}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Terms & Conditions
            </button>
            <button
              type="button"
              onClick={() => openLegal('privacy')}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      <LegalDialog
        open={legalOpen}
        tab={legalTab}
        onChangeTab={setLegalTab}
        onClose={() => setLegalOpen(false)}
      />
    </div>
  );
}
