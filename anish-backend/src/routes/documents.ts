import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { SyncDocument, IASTNode } from '../../../subhankari-database/src/models/Document';
import { sanitizeAST, sanitizeBlockContent } from '../../../mistu-security-qa/src/services/sanitizer';
import { exportDocumentToHTML, exportDocumentToPDF } from '../../../mistu-security-qa/src/services/exporter';
import { invalidateRoomCache, persistRoomNow, getRoomSnapshot } from '../services/yjsSync';

const router = Router();

// List all documents (metadata + block count)
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const docs = await SyncDocument.find({})
      .select('title slug icon version createdBy tags blocks updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = docs.map((d) => ({
      _id: d._id,
      title: d.title,
      slug: d.slug,
      icon: d.icon,
      version: d.version,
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

// Create a new document
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, icon, createdBy, tags, blocks } = req.body || {};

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
              updatedBy: createdBy || 'Rupam Bairagya',
            },
            {
              id: uuidv4(),
              type: 'paragraph',
              content: 'Start typing or insert a block to collaborate in real time...',
              props: {},
              children: [],
              order: 1,
              updatedBy: createdBy || 'Rupam Bairagya',
            },
          ];

    const doc = new SyncDocument({
      title: sanitizeBlockContent(title || 'Untitled Document') || 'Untitled Document',
      icon: icon || '📄',
      createdBy: sanitizeBlockContent(createdBy || 'Rupam Bairagya'),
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
    await persistRoomNow(String(req.params.id));
    const doc = await SyncDocument.findById(req.params.id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const liveState = getRoomSnapshot(String(req.params.id));
    res.json({ document: doc, liveState });
  } catch (err) {
    next(err);
  }
});

// Update document AST directly via REST
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await SyncDocument.findById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
    }

    const { title, icon, blocks, tags } = req.body || {};
    if (typeof title === 'string') {
      doc.title = sanitizeBlockContent(title) || 'Untitled Document';
    }
    if (typeof icon === 'string') {
      doc.icon = icon;
    }
    if (Array.isArray(tags)) {
      doc.tags = tags.map((t) => sanitizeBlockContent(String(t)));
    }
    if (Array.isArray(blocks)) {
      doc.blocks = sanitizeAST(blocks);
      // Clear cached Yjs binary state so next join re-hydrates from updated AST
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
    invalidateRoomCache(String(req.params.id));
    const deleted = await SyncDocument.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Not Found', message: 'Document not found' });
      return;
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
