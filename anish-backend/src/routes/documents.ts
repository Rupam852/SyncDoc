import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { SyncDocument, IASTNode } from '../../../subhankari-database/src/models/Document';
import { sanitizeAST, sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';
import { exportDocumentToHTML, exportDocumentToPDF } from '../../../mistu-security-qa/src/services/exporter';
import { invalidateRoomCache, persistRoomNow, getRoomSnapshot } from '../services/yjsSync';
import { TokenPayload, verifyToken } from '../utils/authCrypto';

const router = Router();

function getAuthUser(req: Request): TokenPayload | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  return token ? verifyToken(token) : null;
}

function canAccessDocument(
  doc: { visibility?: string; ownerId?: unknown },
  user: TokenPayload | null
): boolean {
  if (doc.visibility !== 'private') return true;
  if (!doc.ownerId) return true;
  return Boolean(user && String(doc.ownerId) === user.sub);
}

// List documents accessible to the current user (shared + user's own private docs)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const filter = user
      ? {
          $or: [
            { visibility: { $ne: 'private' } },
            { ownerId: user.sub },
          ],
        }
      : { visibility: { $ne: 'private' } };

    const docs = await SyncDocument.find(filter)
      .select('title slug icon version ownerId visibility createdBy tags blocks updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = docs.map((d) => ({
      _id: d._id,
      title: d.title,
      slug: d.slug,
      icon: d.icon,
      version: d.version,
      ownerId: d.ownerId ? String(d.ownerId) : undefined,
      visibility: d.visibility || 'shared',
      createdBy: d.createdBy,
      tags: d.tags,
      blockCount: Array.isArray(d.blocks) ? d.blocks.length : 0,
      updatedAt: d.updatedAt,
      createdAt: d.createdAt,
    }));

    res.json({ documents: formatted });
  } catch (err) {
    next(err);
  }
});

// Create a new document (bound to logged-in user's profile)
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { title, icon, createdBy, tags, blocks, visibility } = req.body || {};

    const authorName = user?.name || sanitizeBlockContent(createdBy || 'Rupam Bairagya');
    const docVisibility = visibility === 'private' ? 'private' : 'shared';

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
      visibility: docVisibility,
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

    if (!canAccessDocument(doc, user)) {
      res.status(403).json({ error: 'Forbidden', message: 'This document is private to its owner' });
      return;
    }

    const liveState = getRoomSnapshot(String(req.params.id));
    res.json({ document: doc, liveState });
  } catch (err) {
    next(err);
  }
});

// Update document AST or visibility directly via REST
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!canAccessDocument(doc, user)) {
      res.status(403).json({ error: 'Forbidden', message: 'This document is private to its owner' });
      return;
    }

    const { title, icon, blocks, tags, visibility } = req.body || {};
    if (typeof title === 'string') {
      doc.title = sanitizeBlockContent(title) || 'Untitled Document';
    }
    if (typeof icon === 'string') {
      doc.icon = icon;
    }
    if (visibility === 'private' || visibility === 'shared') {
      if (!doc.ownerId || (user && String(doc.ownerId) === user.sub)) {
        doc.visibility = visibility;
      }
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
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

// Delete document
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    if (!canAccessDocument(doc, user)) {
      res.status(403).json({ error: 'Forbidden', message: 'Only the owner can delete a private document' });
      return;
    }

    invalidateRoomCache(String(req.params.id));
    await SyncDocument.findByIdAndDelete(req.params.id);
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
