import PDFDocument from 'pdfkit';
import { IASTNode, ISyncDocument } from '../../../subhankari-database/src/models/Document';
import { escapeHtml, sanitizeBlockContent, sanitizeHTMLOutput } from './sanitizer';

function renderInlineMarkdown(raw: string): string {
  let html = escapeHtml(sanitizeBlockContent(raw));
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/gi,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  return html.replace(/\n/g, '<br />');
}

function renderNodeToHtml(node: IASTNode, depth = 0): string {
  const safeId = escapeHtml(node.id);
  const childrenHtml =
    node.children && node.children.length > 0
      ? `<div class="ast-children" data-depth="${depth + 1}">${node.children
          .map((child) => renderNodeToHtml(child, depth + 1))
          .join('\n')}</div>`
      : '';

  switch (node.type) {
    case 'heading': {
      const level = [1, 2, 3].includes(Number(node.props?.level)) ? Number(node.props.level) : 1;
      const text = renderInlineMarkdown(node.content);
      return `<h${level} data-block-id="${safeId}">${text}</h${level}>${childrenHtml}`;
    }
    case 'paragraph': {
      const text = renderInlineMarkdown(node.content);
      return `<p data-block-id="${safeId}">${text}</p>${childrenHtml}`;
    }
    case 'code': {
      const lang = escapeHtml(String(node.props?.language || 'text'));
      const code = escapeHtml(sanitizeBlockContent(node.content, true));
      return `<pre class="code-block" data-block-id="${safeId}" data-lang="${lang}"><code>${code}</code></pre>${childrenHtml}`;
    }
    case 'list': {
      const listType = node.props?.listType || 'bullet';
      const text = renderInlineMarkdown(node.content);
      if (listType === 'check') {
        const checked = node.props?.checked ? 'checked' : '';
        return `<ul class="checklist" data-block-id="${safeId}"><li><input type="checkbox" ${checked} disabled /> <span>${text}</span>${childrenHtml}</li></ul>`;
      }
      const tag = listType === 'ordered' ? 'ol' : 'ul';
      return `<${tag} data-block-id="${safeId}"><li>${text}${childrenHtml}</li></${tag}>`;
    }
    case 'blockquote': {
      const text = renderInlineMarkdown(node.content);
      return `<blockquote data-block-id="${safeId}">${text}${childrenHtml}</blockquote>`;
    }
    case 'callout': {
      const tone = escapeHtml(String(node.props?.tone || 'info'));
      const text = renderInlineMarkdown(node.content);
      return `<div class="callout callout-${tone}" data-block-id="${safeId}">${text}${childrenHtml}</div>`;
    }
    case 'divider':
      return `<hr data-block-id="${safeId}" />`;
    case 'diagram': {
      const code = escapeHtml(sanitizeBlockContent(node.content, true));
      return `<pre class="code-block" data-block-id="${safeId}" data-lang="mermaid"><code>${code}</code></pre>${childrenHtml}`;
    }
    default: {
      const text = renderInlineMarkdown(node.content);
      return `<p data-block-id="${safeId}">${text}</p>${childrenHtml}`;
    }
  }
}

/**
 * Converts a SyncDoc document AST into a clean, XSS-sanitized standalone HTML document.
 */
export function exportDocumentToHTML(doc: Pick<ISyncDocument, 'title' | 'icon' | 'blocks' | 'version' | 'updatedAt'>): string {
  const safeTitle = escapeHtml(sanitizeBlockContent(doc.title || 'Untitled Document'));
  const rawBody = (doc.blocks || []).map((b) => renderNodeToHtml(b, 0)).join('\n');
  const sanitizedBody = sanitizeHTMLOutput(rawBody);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — SyncDoc Export</title>
  <style>
    :root { color-scheme: light; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.65;
      color: #111827;
      max-width: 820px;
      margin: 48px auto;
      padding: 0 24px;
      background: #ffffff;
    }
    header {
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 16px;
      margin-bottom: 32px;
    }
    header .meta {
      font-size: 13px;
      color: #6b7280;
    }
    h1 { font-size: 2rem; font-weight: 700; margin: 1.5rem 0 0.75rem; letter-spacing: -0.02em; }
    h2 { font-size: 1.5rem; font-weight: 600; margin: 1.25rem 0 0.5rem; }
    h3 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
    p { margin: 0.75rem 0; color: #1f2937; }
    pre.code-block {
      background: #0f172a;
      color: #e2e8f0;
      padding: 16px;
      border-radius: 10px;
      overflow-x: auto;
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.875rem;
      line-height: 1.5;
    }
    blockquote {
      border-left: 4px solid #6366f1;
      margin: 1rem 0;
      padding: 8px 16px;
      background: #f8fafc;
      color: #334155;
      border-radius: 0 8px 8px 0;
    }
    .callout {
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: 10px;
      padding: 14px 18px;
      margin: 1rem 0;
      color: #1e1b4b;
    }
    ul, ol { padding-left: 1.5rem; margin: 0.5rem 0; }
    ul.checklist { list-style: none; padding-left: 0.25rem; }
    .ast-children { margin-left: 24px; border-left: 2px solid #e5e7eb; padding-left: 12px; }
    hr { border: none; border-top: 1px solid #e5e7eb; margin: 1.5rem 0; }
  </style>
</head>
<body>
  <header>
    <h1>${safeTitle}</h1>
    <div class="meta">Exported from SyncDoc · Version ${doc.version || 1} · ${new Date(doc.updatedAt || Date.now()).toUTCString()}</div>
  </header>
  <main>
    ${sanitizedBody}
  </main>
</body>
</html>`;
}

function renderNodeToPDF(pdf: PDFKit.PDFDocument, node: IASTNode, depth = 0): void {
  const indent = depth * 18;
  const startX = 56 + indent;
  const maxWidth = 500 - indent;

  switch (node.type) {
    case 'heading': {
      const level = Number(node.props?.level || 1);
      const fontSize = level === 1 ? 20 : level === 2 ? 16 : 13;
      pdf.moveDown(0.5);
      pdf.font('Helvetica-Bold').fontSize(fontSize).fillColor('#111827');
      pdf.text(sanitizeBlockContent(node.content), startX, pdf.y, { width: maxWidth });
      pdf.moveDown(0.3);
      break;
    }
    case 'paragraph': {
      pdf.font('Helvetica').fontSize(11).fillColor('#1f2937');
      pdf.text(sanitizeBlockContent(node.content), startX, pdf.y, { width: maxWidth, lineGap: 3 });
      pdf.moveDown(0.4);
      break;
    }
    case 'code': {
      const lang = String(node.props?.language || 'code').toUpperCase();
      pdf.moveDown(0.2);
      pdf.font('Courier-Bold').fontSize(8).fillColor('#6366f1');
      pdf.text(`[${lang}]`, startX, pdf.y);
      pdf.font('Courier').fontSize(9.5).fillColor('#0f172a');
      pdf.text(sanitizeBlockContent(node.content, true), startX + 8, pdf.y + 2, {
        width: maxWidth - 16,
        lineGap: 2,
      });
      pdf.moveDown(0.5);
      break;
    }
    case 'list': {
      const listType = node.props?.listType || 'bullet';
      const prefix =
        listType === 'check'
          ? node.props?.checked
            ? '[x] '
            : '[ ] '
          : listType === 'ordered'
          ? `${(node.order ?? 0) + 1}. `
          : '• ';
      pdf.font('Helvetica').fontSize(11).fillColor('#1f2937');
      pdf.text(`${prefix}${sanitizeBlockContent(node.content)}`, startX + 8, pdf.y, {
        width: maxWidth - 8,
      });
      pdf.moveDown(0.25);
      break;
    }
    case 'blockquote':
    case 'callout': {
      pdf.font('Helvetica-Oblique').fontSize(11).fillColor('#334155');
      pdf.text(`| ${sanitizeBlockContent(node.content)}`, startX + 10, pdf.y, {
        width: maxWidth - 10,
      });
      pdf.moveDown(0.4);
      break;
    }
    case 'divider': {
      pdf.moveDown(0.3);
      const y = pdf.y;
      pdf.moveTo(startX, y).lineTo(startX + maxWidth, y).strokeColor('#d1d5db').lineWidth(1).stroke();
      pdf.moveDown(0.5);
      break;
    }
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      renderNodeToPDF(pdf, child, depth + 1);
    }
  }
}

/**
 * Generates a clean PDF buffer from a SyncDoc AST document.
 */
export function exportDocumentToPDF(
  doc: Pick<ISyncDocument, 'title' | 'blocks' | 'version' | 'updatedAt'>
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const pdf = new PDFDocument({ margin: 56, size: 'A4' });
      const chunks: Buffer[] = [];

      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      // Header
      pdf.font('Helvetica-Bold').fontSize(24).fillColor('#0f172a');
      pdf.text(sanitizeBlockContent(doc.title || 'Untitled Document'));
      pdf.moveDown(0.2);
      pdf.font('Helvetica').fontSize(9).fillColor('#64748b');
      pdf.text(
        `SyncDoc Export · Version ${doc.version || 1} · ${new Date(doc.updatedAt || Date.now()).toUTCString()}`
      );
      pdf.moveDown(0.6);
      pdf.moveTo(56, pdf.y).lineTo(540, pdf.y).strokeColor('#e2e8f0').lineWidth(1).stroke();
      pdf.moveDown(0.8);

      for (const block of doc.blocks || []) {
        renderNodeToPDF(pdf, block, 0);
      }

      pdf.end();
    } catch (err) {
      reject(err);
    }
  });
}

// HTML Export: builds standalone responsive HTML document from AST blocks.

// Portable Exports: formats sanitized AST nodes into HTML, MS Word (.doc), and PDFKit (.pdf).

// PDF Export: renders headings, code blocks, lists, and quotes via PDFKit.
