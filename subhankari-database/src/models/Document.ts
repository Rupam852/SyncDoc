import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export type ASTNodeType =
  | 'heading'
  | 'paragraph'
  | 'code'
  | 'list'
  | 'blockquote'
  | 'callout'
  | 'divider'
  | 'diagram';

export interface IASTNodeProps {
  level?: 1 | 2 | 3;
  language?: string;
  listType?: 'bullet' | 'ordered' | 'check';
  checked?: boolean;
  tone?: 'info' | 'warning' | 'success';
  [key: string]: unknown;
}

export interface IASTNode {
  id: string;
  type: ASTNodeType;
  content: string;
  props: IASTNodeProps;
  children: IASTNode[];
  order: number;
  updatedBy?: string;
  updatedAt?: Date;
}

export type ShareRole = 'read' | 'write' | 'full';

export interface ISharedUser {
  userId: string;
  name: string;
  email: string;
  color: string;
  avatarUrl?: string;
  role: ShareRole;
  joinedAt: Date;
}

export interface IBlockedUser {
  userId: string;
  name: string;
  email: string;
  blockedAt: Date;
}

export interface ISyncDocument extends MongooseDocument {
  title: string;
  slug: string;
  icon: string;
  blocks: IASTNode[];
  yjsState?: Buffer;
  version: number;
  ownerId?: mongoose.Types.ObjectId;
  ownerEmail?: string;
  visibility: 'private' | 'shared';
  isSharingEnabled: boolean;
  shareCode?: string;
  defaultShareRole: ShareRole;
  sharedWith: ISharedUser[];
  blockedUsers: IBlockedUser[];
  pinnedBy: string[];
  createdBy: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const VALID_NODE_TYPES: ASTNodeType[] = [
  'heading',
  'paragraph',
  'code',
  'list',
  'blockquote',
  'callout',
  'divider',
  'diagram',
];

const MAX_AST_DEPTH = 8;

const ASTNodeSchema = new Schema<IASTNode>(
  {
    id: {
      type: String,
      required: [true, 'AST node id is required'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'AST node type is required'],
      enum: VALID_NODE_TYPES,
    },
    content: {
      type: String,
      default: '',
    },
    props: {
      type: Schema.Types.Mixed,
      default: {},
    },
    order: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    updatedBy: {
      type: String,
      default: 'System',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// Recursive hierarchical children definition
ASTNodeSchema.add({
  children: {
    type: [ASTNodeSchema],
    default: [],
  },
});

const SyncDocumentSchema = new Schema<ISyncDocument>(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
      default: 'Untitled Document',
    },
    slug: {
      type: String,
      trim: true,
      index: true,
    },
    icon: {
      type: String,
      default: '📄',
    },
    blocks: {
      type: [ASTNodeSchema],
      default: [],
    },
    yjsState: {
      type: Buffer,
      select: false,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    ownerEmail: {
      type: String,
      default: '',
    },
    visibility: {
      type: String,
      enum: ['private', 'shared'],
      default: 'private',
    },
    isSharingEnabled: {
      type: Boolean,
      default: false,
    },
    shareCode: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },
    defaultShareRole: {
      type: String,
      enum: ['read', 'write', 'full'],
      default: 'write',
    },
    sharedWith: {
      type: [
        new Schema<ISharedUser>(
          {
            userId: { type: String, required: true },
            name: { type: String, required: true },
            email: { type: String, default: '' },
            color: { type: String, default: '#4f46e5' },
            avatarUrl: { type: String, default: '' },
            role: { type: String, enum: ['read', 'write', 'full'], default: 'write' },
            joinedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    blockedUsers: {
      type: [
        new Schema<IBlockedUser>(
          {
            userId: { type: String, required: true },
            name: { type: String, required: true },
            email: { type: String, default: '' },
            blockedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    pinnedBy: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: String,
      default: 'Rupam Bairagya',
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Recursively validates AST tree integrity:
 * 1. Ensures every node ID is unique across the entire document tree.
 * 2. Enforces max nesting depth to prevent cyclic or runaway trees.
 * 3. Validates node-type-specific props (heading level, listType, etc.).
 * 4. Normalizes `order` indices at each level.
 */
function validateAndNormalizeAST(
  nodes: IASTNode[],
  seenIds: Set<string>,
  depth: number
): void {
  if (depth > MAX_AST_DEPTH) {
    throw new Error(`AST tree exceeds maximum allowed depth of ${MAX_AST_DEPTH}`);
  }

  if (!Array.isArray(nodes)) {
    throw new Error('AST blocks must be an array');
  }

  // Sort by existing order before normalizing so relative order is preserved
  nodes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];

    if (!node.id || typeof node.id !== 'string') {
      throw new Error(`AST node at index ${i} (depth ${depth}) is missing a valid string id`);
    }

    if (seenIds.has(node.id)) {
      throw new Error(`Duplicate AST node id detected: "${node.id}"`);
    }
    seenIds.add(node.id);

    if (!VALID_NODE_TYPES.includes(node.type)) {
      throw new Error(`Invalid AST node type "${node.type}" on node "${node.id}"`);
    }

    node.order = i;
    node.props = node.props && typeof node.props === 'object' ? node.props : {};
    node.content = typeof node.content === 'string' ? node.content : '';

    if (node.type === 'heading') {
      const lvl = Number(node.props.level ?? 1);
      node.props.level = ([1, 2, 3].includes(lvl) ? lvl : 1) as 1 | 2 | 3;
    }

    if (node.type === 'list') {
      const lt = node.props.listType;
      node.props.listType = lt === 'ordered' || lt === 'check' ? lt : 'bullet';
    }

    if (node.type === 'code' && !node.props.language) {
      node.props.language = 'typescript';
    }

    if (node.type === 'divider') {
      node.content = '';
    }

    if (Array.isArray(node.children) && node.children.length > 0) {
      validateAndNormalizeAST(node.children, seenIds, depth + 1);
    } else {
      node.children = [];
    }
  }
}

SyncDocumentSchema.pre('save', function (next) {
  try {
    const seenIds = new Set<string>();
    validateAndNormalizeAST(this.blocks, seenIds, 0);

    if (!this.slug) {
      this.slug =
        this.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'untitled';
    }

    if (!this.isNew && this.isModified('blocks')) {
      this.version = (this.version || 1) + 1;
    }

    next();
  } catch (err) {
    next(err as Error);
  }
});

SyncDocumentSchema.index({ updatedAt: -1 });
SyncDocumentSchema.index({ title: 'text', tags: 'text' });

export const SyncDocument = mongoose.model<ISyncDocument>('SyncDocument', SyncDocumentSchema);

// Document Schema: stores AST blocks array and binary yjsState snapshot.

// Access Control Lists: tracks sharedUsers role mappings and blockedUsers IDs per document.

// Sharing Fields: shareCode, isShared, defaultAccess, sharedUsers, blockedUsers.
