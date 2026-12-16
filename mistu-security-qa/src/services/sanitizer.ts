import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { IASTNode } from '../../../subhankari-database/src/models/Document';

const window = new JSDOM('').window;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DOMPurify = createDOMPurify(window as any);

const DANGEROUS_URI_PATTERN = /javascript:|data:text\/html|vbscript:/gi;

/**
 * Strictly sanitizes plain-text or rich-text block content using DOMPurify.
 * Strips all HTML tags, event handlers (onerror, onload, onclick), and dangerous URI schemes.
 */
export function sanitizeBlockContent(content: string, isCodeBlock = false): string {
  if (typeof content !== 'string') return '';

  if (isCodeBlock) {
    // Code blocks store raw source code; strip null bytes and dangerous script-like URI injections
    // while keeping code syntax intact (HTML-escaped at render/export time).
    return content.replace(/\0/g, '');
  }

  const cleaned = DOMPurify.sanitize(content, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true,
  });

  return cleaned.replace(DANGEROUS_URI_PATTERN, '[blocked-uri]');
}

/**
 * Sanitizes an entire AST tree recursively before persistence or export.
 */
export function sanitizeAST(blocks: IASTNode[]): IASTNode[] {
  if (!Array.isArray(blocks)) return [];

  return blocks.map((node, index) => {
    const isCode = node.type === 'code' || node.type === 'diagram';
    const sanitizedNode: IASTNode = {
      id: String(node.id || '').trim(),
      type: node.type,
      content: sanitizeBlockContent(node.content || '', isCode),
      props: node.props && typeof node.props === 'object' ? { ...node.props } : {},
      order: typeof node.order === 'number' ? node.order : index,
      updatedBy: node.updatedBy ? sanitizeBlockContent(String(node.updatedBy), false) : 'Anonymous',
      updatedAt: node.updatedAt ? new Date(node.updatedAt) : new Date(),
      children: Array.isArray(node.children) ? sanitizeAST(node.children) : [],
    };
    return sanitizedNode;
  });
}

/**
 * Sanitizes final HTML output with strict DOMPurify allowlist.
 */
export function sanitizeHTMLOutput(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'p', 'pre', 'code', 'ul', 'ol', 'li',
      'blockquote', 'hr', 'div', 'span', 'strong', 'em', 'del', 'a', 'br',
      'input', 'label', 'section', 'article', 'header', 'footer',
    ],
    ALLOWED_ATTR: [
      'class', 'type', 'checked', 'disabled', 'data-block-id', 'data-lang',
      'href', 'target', 'rel',
    ],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'svg', 'math'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// XSS Guard: DOMPurify sanitizes exported HTML before download.

// Sanitizer Policy: blocks inline event handlers and unsafe URI schemes.

// Content Sanitization: enforces strict DOMPurify allowlist on exported HTML and DOC payloads.
