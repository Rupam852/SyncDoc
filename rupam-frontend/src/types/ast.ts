export type ASTNodeType =
  | 'heading'
  | 'paragraph'
  | 'code'
  | 'list'
  | 'blockquote'
  | 'callout'
  | 'divider'
  | 'diagram';

export interface ASTNodeProps {
  level?: 1 | 2 | 3;
  language?: string;
  listType?: 'bullet' | 'ordered' | 'check';
  listStyle?:
    | 'disc'
    | 'circle'
    | 'square'
    | 'decimal'
    | 'lower-alpha'
    | 'upper-alpha'
    | 'lower-roman'
    | 'upper-roman';
  checked?: boolean;
  tone?: 'info' | 'warning' | 'success';
  align?: 'left' | 'center' | 'right';
  [key: string]: unknown;
}

export interface ASTNode {
  id: string;
  type: ASTNodeType;
  content: string;
  props: ASTNodeProps;
  children: ASTNode[];
  order: number;
  updatedBy?: string;
}

export type ShareRole = 'read' | 'write' | 'full';
export type DocAccessRole = 'owner' | ShareRole;

export interface SharedUser {
  userId: string;
  name: string;
  email: string;
  color: string;
  avatarUrl?: string;
  role: ShareRole;
  joinedAt: string;
}

export interface BlockedUser {
  userId: string;
  name: string;
  email: string;
  blockedAt: string;
}

export interface DocumentSummary {
  _id: string;
  title: string;
  slug: string;
  icon: string;
  version: number;
  ownerId?: string;
  ownerEmail?: string;
  visibility?: 'private' | 'shared';
  isSharingEnabled?: boolean;
  myRole?: DocAccessRole;
  defaultShareRole?: ShareRole;
  shareCode?: string;
  sharedWith?: SharedUser[];
  blockedUsers?: BlockedUser[];
  sharedCount?: number;
  isPinned?: boolean;
  createdBy: string;
  tags: string[];
  blockCount: number;
  updatedAt: string;
  createdAt: string;
}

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

export interface CollaboratorIdentity {
  id: string;
  name: string;
  email?: string;
  color: string;
  avatarUrl?: string;
}

// AST Types: defines block node types and per-block presentation props.
