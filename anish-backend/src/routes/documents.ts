import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  SyncDocument,
  IASTNode,
  ShareRole,
  ISharedUser,
} from '../../../subhankari-database/src/models/Document';
import { User } from '../../../subhankari-database/src/models/User';
import { sanitizeAST, sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';
import { exportDocumentToHTML, exportDocumentToPDF } from '../../../mistu-security-qa/src/services/exporter';
import {
  enforceRoomAccess,
  getRoomSnapshot,
  invalidateRoomCache,
  notifySharingToggled,
  notifyUser,
  persistRoomNow,
  revokeAllSharedAccess,
  syncRoomTitle,
} from '../services/yjsSync';
import { TokenPayload, verifyToken } from '../utils/authCrypto';

const router = Router();

const VALID_ROLES: ShareRole[] = ['read', 'write', 'full'];

function getAuthUser(req: Request): TokenPayload | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  return token ? verifyToken(token) : null;
}

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[crypto.randomInt(0, chars.length)]).join('');
  return `SYNC-${part(4)}-${part(4)}`;
}

type DocAccessRole = 'owner' | 'full' | 'write' | 'read' | null;

function getUserDocRole(
  doc: { ownerId?: unknown; visibility?: string; isSharingEnabled?: boolean; sharedWith?: ISharedUser[] },
  user: TokenPayload | null
): DocAccessRole {
  if (doc.ownerId && user && String(doc.ownerId) === user.sub) {
    return 'owner';
  }
  if (user && Array.isArray(doc.sharedWith)) {
    const entry = doc.sharedWith.find((s) => s.userId === user.sub);
    if (entry) return entry.role;
  }
  if (!doc.ownerId && doc.visibility === 'shared') {
    return 'write';
  }
  return null;
}

// List documents accessible to the current user (owned + joined via shareCode + unowned seeded docs)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const filter = user
      ? {
          $or: [
            { ownerId: user.sub },
            { 'sharedWith.userId': user.sub },
            { ownerId: { $exists: false }, visibility: 'shared' },
          ],
        }
      : { ownerId: { $exists: false }, visibility: 'shared' };

    const docs = await SyncDocument.find(filter)
      .select(
        'title slug icon version ownerId ownerEmail visibility isSharingEnabled shareCode defaultShareRole sharedWith blockedUsers createdBy tags blocks updatedAt createdAt'
      )
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = docs.map((d) => {
      const myRole = getUserDocRole(d, user) || 'write';
      const isOwner = myRole === 'owner';
      return {
        _id: d._id,
        title: d.title,
        slug: d.slug,
        icon: d.icon,
        version: d.version,
        ownerId: d.ownerId ? String(d.ownerId) : undefined,
        ownerEmail: d.ownerEmail || '',
        visibility: d.visibility || 'private',
        isSharingEnabled: Boolean(d.isSharingEnabled),
        myRole,
        defaultShareRole: d.defaultShareRole || 'write',
        shareCode: isOwner ? d.shareCode : undefined,
        sharedWith: isOwner ? d.sharedWith || [] : undefined,
        blockedUsers: isOwner ? d.blockedUsers || [] : undefined,
        sharedCount: Array.isArray(d.sharedWith) ? d.sharedWith.length : 0,
        isPinned: Boolean(user && Array.isArray(d.pinnedBy) && d.pinnedBy.includes(user.sub)),
        createdBy: d.createdBy,
        tags: d.tags,
        blockCount: Array.isArray(d.blocks) ? d.blocks.length : 0,
        updatedAt: d.updatedAt,
        createdAt: d.createdAt,
      };
    });

    formatted.sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
    res.json({ documents: formatted });
  } catch (err) {
    next(err);
  }
});

// Create a new document (defaults to private with sharing OFF)
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { title, icon, createdBy, tags, blocks, visibility } = req.body || {};

    const authorName = user?.name || sanitizeBlockContent(createdBy || 'Rupam Bairagya');
    const docVisibility = visibility === 'shared' ? 'shared' : user ? 'private' : 'shared';

    const defaultBlocks: IASTNode[] =
      Array.isArray(blocks) && blocks.length > 0
        ? sanitizeAST(blocks)
        : [
            {
              id: uuidv4(),
              type: 'heading',
              content: sanitizeBlockContent(title || 'Untitled Document'),
              props: { level: 1 },
              children: [],
              order: 0,
              updatedBy: authorName,
            },
            {
              id: uuidv4(),
              type: 'paragraph',
              content: 'Start typing or insert a block to collaborate in real time...',
              props: {},
              children: [],
              order: 1,
              updatedBy: authorName,
            },
          ];

    const doc = new SyncDocument({
      title: sanitizeBlockContent(title || 'Untitled Document') || 'Untitled Document',
      icon: icon || '📄',
      ownerId: user?.sub || undefined,
      ownerEmail: user?.email || '',
      visibility: docVisibility,
      isSharingEnabled: false,
      defaultShareRole: 'write',
      sharedWith: [],
      blockedUsers: [],
      createdBy: authorName,
      tags: Array.isArray(tags) ? tags.map((t) => sanitizeBlockContent(String(t))) : [],
      blocks: defaultBlocks,
    });

    await doc.save();
    res.status(201).json({ document: doc });
  } catch (err) {
    next(err);
  }
});

// Join a shared document via Share Code
router.post('/join', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Please sign in to join a shared file' });
      return;
    }

    const rawCode = String(req.body?.shareCode || '').trim().toUpperCase();
    if (!rawCode) {
      res.status(400).json({ error: 'Validation Error', message: 'Share code is required' });
      return;
    }

    const doc = await SyncDocument.findOne({ shareCode: rawCode });
    if (!doc) {
      res.status(404).json({
        error: 'Not Found',
        message: 'File does not exist or the share code is invalid.',
      });
      return;
    }

    if (doc.ownerId && String(doc.ownerId) === user.sub) {
      res.json({ documentId: String(doc._id), role: 'owner', alreadyOwner: true });
      return;
    }

    const isBlocked = (doc.blockedUsers || []).some((b) => b.userId === user.sub);
    if (isBlocked) {
      res.status(403).json({
        error: 'Blocked',
        message: 'You have been blocked from accessing this file by the owner.',
      });
      return;
    }

    if (!doc.isSharingEnabled) {
      res.status(403).json({
        error: 'SharingDisabled',
        message: `Sharing is currently turned OFF by the owner (${doc.ownerEmail || doc.createdBy}).`,
      });
      return;
    }

    const existing = doc.sharedWith.find((s) => s.userId === user.sub);
    if (!existing) {
      const dbUser = await User.findById(user.sub).lean();
      doc.sharedWith.push({
        userId: user.sub,
        name: user.name,
        email: user.email,
        color: user.color,
        avatarUrl: dbUser?.avatarUrl || '',
        role: doc.defaultShareRole || 'write',
        joinedAt: new Date(),
      });
      await doc.save();

      if (doc.ownerId) {
        notifyUser(String(doc.ownerId), 'documents-changed', {
          docId: String(doc._id),
          action: 'user-joined',
        });
      }
    }

    const assignedRole = existing ? existing.role : doc.defaultShareRole || 'write';
    res.json({
      documentId: String(doc._id),
      title: doc.title,
      role: assignedRole,
    });
  } catch (err) {
    next(err);
  }
});

// Toggle Sharing ON/OFF, generate Share Code, or set defaultShareRole (Owner only)
router.post('/:id/share', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the document owner can manage sharing' });
      return;
    }

    const prevSharing = Boolean(doc.isSharingEnabled);
    doc.visibility = 'private';
    if (typeof req.body?.isSharingEnabled === 'boolean') {
      doc.isSharingEnabled = req.body.isSharingEnabled;
    }

    const requestedRole = req.body?.defaultShareRole as ShareRole | undefined;
    if (requestedRole && VALID_ROLES.includes(requestedRole)) {
      doc.defaultShareRole = requestedRole;
    }

    if (!doc.shareCode) {
      doc.shareCode = generateShareCode();
    }

    if (!doc.ownerEmail && user.email) {
      doc.ownerEmail = user.email;
    }

    await doc.save();

    if (prevSharing !== doc.isSharingEnabled) {
      notifySharingToggled(
        String(doc._id),
        doc.isSharingEnabled,
        user.sub,
        doc.createdBy || user.name,
        doc.ownerEmail || user.email,
        doc.sharedWith.map((s) => s.userId)
      );
    }

    res.json({
      isSharingEnabled: doc.isSharingEnabled,
      shareCode: doc.shareCode,
      defaultShareRole: doc.defaultShareRole,
      sharedWith: doc.sharedWith,
      blockedUsers: doc.blockedUsers,
    });
  } catch (err) {
    next(err);
  }
});

// Regenerate Share Code & immediately revoke all existing shared users (Owner only)
router.post('/:id/share/regenerate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the document owner can regenerate the share code' });
      return;
    }

    const affectedUserIds = doc.sharedWith.map((s) => s.userId);
    doc.shareCode = generateShareCode();
    doc.sharedWith = [];
    await doc.save();

    revokeAllSharedAccess(String(doc._id), user.sub, affectedUserIds);

    res.json({
      isSharingEnabled: doc.isSharingEnabled,
      shareCode: doc.shareCode,
      defaultShareRole: doc.defaultShareRole,
      sharedWith: [],
      blockedUsers: doc.blockedUsers,
    });
  } catch (err) {
    next(err);
  }
});

// Update a specific shared user's role (Owner only)
router.patch('/:id/share/users/:targetUserId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the owner can update user permissions' });
      return;
    }

    const nextRole = req.body?.role as ShareRole;
    if (!VALID_ROLES.includes(nextRole)) {
      res.status(400).json({ error: 'Validation Error', message: 'Role must be read, write, or full' });
      return;
    }

    const target = doc.sharedWith.find((s) => s.userId === req.params.targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Not Found', message: 'User does not have access to this document' });
      return;
    }

    target.role = nextRole;
    await doc.save();

    enforceRoomAccess(String(doc._id), String(req.params.targetUserId), nextRole);

    res.json({ sharedWith: doc.sharedWith });
  } catch (err) {
    next(err);
  }
});

// Remove a specific shared user's access (Owner only — can rejoin with code)
router.delete('/:id/share/users/:targetUserId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the owner can remove user access' });
      return;
    }

    const targetId = String(req.params.targetUserId);
    doc.sharedWith = doc.sharedWith.filter((s) => s.userId !== targetId);
    await doc.save();

    enforceRoomAccess(String(doc._id), targetId, 'removed');

    res.json({ sharedWith: doc.sharedWith });
  } catch (err) {
    next(err);
  }
});

// Block a specific user (Owner only — removes access AND prevents rejoining with code)
router.post('/:id/share/users/:targetUserId/block', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the owner can block users' });
      return;
    }

    const targetId = String(req.params.targetUserId);
    const target = doc.sharedWith.find((s) => s.userId === targetId);
    doc.sharedWith = doc.sharedWith.filter((s) => s.userId !== targetId);

    if (!doc.blockedUsers.some((b) => b.userId === targetId)) {
      doc.blockedUsers.push({
        userId: targetId,
        name: target?.name || 'Blocked User',
        email: target?.email || '',
        blockedAt: new Date(),
      });
    }

    await doc.save();
    enforceRoomAccess(String(doc._id), targetId, 'removed');

    res.json({ sharedWith: doc.sharedWith, blockedUsers: doc.blockedUsers });
  } catch (err) {
    next(err);
  }
});

// Unblock a user (Owner only)
router.delete('/:id/share/blocked/:targetUserId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!user || (doc.ownerId && String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the owner can unblock users' });
      return;
    }

    const targetId = String(req.params.targetUserId);
    const blockedEntry = doc.blockedUsers.find((b) => b.userId === targetId);
    doc.blockedUsers = doc.blockedUsers.filter((b) => b.userId !== targetId);

    if (!doc.sharedWith.some((s) => s.userId === targetId)) {
      const dbUser = await User.findById(targetId).lean();
      if (dbUser || blockedEntry) {
        doc.sharedWith.push({
          userId: targetId,
          name: dbUser?.name || blockedEntry?.name || 'Collaborator',
          email: dbUser?.email || blockedEntry?.email || '',
          color: dbUser?.color || '#6366f1',
          avatarUrl: dbUser?.avatarUrl || '',
          role: doc.defaultShareRole || 'write',
          joinedAt: new Date(),
        });
      }
    }

    await doc.save();
    notifyUser(targetId, 'documents-changed', { docId: String(doc._id), action: 'unblocked' });

    res.json({ sharedWith: doc.sharedWith, blockedUsers: doc.blockedUsers });
  } catch (err) {
    next(err);
  }
});

// Toggle personal Pin / Star on a document (any user with access)
router.patch('/:id/pin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Sign in required' });
      return;
    }

    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const role = getUserDocRole(doc, user);
    if (!role) {
      res.status(403).json({ error: 'Forbidden', message: 'You do not have access to this document' });
      return;
    }

    const pinnedBy = Array.isArray(doc.pinnedBy) ? doc.pinnedBy : [];
    const alreadyPinned = pinnedBy.includes(user.sub);
    doc.pinnedBy = alreadyPinned
      ? pinnedBy.filter((uid) => uid !== user.sub)
      : [...pinnedBy, user.sub];
    await doc.save();

    res.json({ isPinned: !alreadyPinned });
  } catch (err) {
    next(err);
  }
});

// Get single document by ID
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    await persistRoomNow(String(req.params.id));
    const doc = await SyncDocument.findById(req.params.id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const role = getUserDocRole(doc, user);
    if (!role) {
      res.status(403).json({ error: 'Forbidden', message: 'You do not have access to this document' });
      return;
    }

    if (role !== 'owner' && doc.ownerId && !doc.isSharingEnabled) {
      res.status(403).json({
        error: 'SharingPaused',
        message: 'Shared file is private. Please contact the file owner.',
        ownerName: doc.createdBy,
        ownerEmail: doc.ownerEmail || '',
      });
      return;
    }

    const liveState = getRoomSnapshot(String(req.params.id));
    res.json({ document: doc, myRole: role, liveState });
  } catch (err) {
    next(err);
  }
});

// Update document AST or metadata directly via REST
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const role = getUserDocRole(doc, user);
    if (!role || role === 'read') {
      res.status(403).json({ error: 'Forbidden', message: 'You do not have write permission for this document' });
      return;
    }

    if (role !== 'owner' && doc.ownerId && !doc.isSharingEnabled) {
      res.status(403).json({ error: 'SharingPaused', message: 'Shared file is currently private.' });
      return;
    }

    const { title, icon, blocks, tags } = req.body || {};
    let titleUpdated = false;
    if (typeof title === 'string') {
      doc.title = sanitizeBlockContent(title) || 'Untitled Document';
      titleUpdated = true;
    }
    let iconUpdated = false;
    if (typeof icon === 'string') {
      doc.icon = icon.slice(0, 8) || '📄';
      iconUpdated = true;
    }
    if (Array.isArray(tags)) {
      doc.tags = tags.map((t) => sanitizeBlockContent(String(t)));
    }
    if (Array.isArray(blocks)) {
      doc.blocks = sanitizeAST(blocks);
      doc.yjsState = undefined;
      invalidateRoomCache(String(req.params.id));
    }

    await doc.save();

    if (titleUpdated || iconUpdated) {
      if (titleUpdated) {
        syncRoomTitle(String(doc._id), doc.title);
      }
      const action = titleUpdated ? 'renamed' : 'icon-updated';
      if (doc.ownerId && (!user || String(doc.ownerId) !== user.sub)) {
        notifyUser(String(doc.ownerId), 'documents-changed', { docId: String(doc._id), action });
      }
      for (const s of doc.sharedWith) {
        if (!user || s.userId !== user.sub) {
          notifyUser(s.userId, 'documents-changed', { docId: String(doc._id), action });
        }
      }
    }

    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

// Delete document (Owner only, or unowned legacy/test docs)
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (doc.ownerId && (!user || String(doc.ownerId) !== user.sub)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the document owner can delete this document' });
      return;
    }

    const affectedUserIds = doc.sharedWith.map((s) => s.userId);
    invalidateRoomCache(String(req.params.id));
    await SyncDocument.findByIdAndDelete(req.params.id);

    for (const uid of affectedUserIds) {
      notifyUser(uid, 'documents-changed', { docId: String(req.params.id), action: 'deleted' });
      notifyUser(uid, 'access-revoked', {
        docId: String(req.params.id),
        reason: 'This file was deleted by the owner.',
      });
    }

    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

// Export sanitized HTML
router.get('/:id/export/html', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await persistRoomNow(String(req.params.id));
    const doc = await SyncDocument.findById(req.params.id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const html = exportDocumentToHTML(doc);
    const filename = `${doc.slug || 'syncdoc'}.html`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(html);
  } catch (err) {
    next(err);
  }
});

// Export Word (.doc) using sanitized HTML
router.get('/:id/export/doc', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await persistRoomNow(String(req.params.id));
    const doc = await SyncDocument.findById(req.params.id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const html = exportDocumentToHTML(doc);
    const filename = `${doc.slug || 'syncdoc'}.doc`;
    res.setHeader('Content-Type', 'application/msword; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(html);
  } catch (err) {
    next(err);
  }
});

// Export PDF
router.get('/:id/export/pdf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await persistRoomNow(String(req.params.id));
    const doc = await SyncDocument.findById(req.params.id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const pdfBuffer = await exportDocumentToPDF(doc);
    const filename = `${doc.slug || 'syncdoc'}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;

// Document Routes: CRUD, share code management, pinning, and multi-format export.
