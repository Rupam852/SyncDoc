/**
 * Safe, deterministic bidirectional converter between inline Markdown
 * (stored in Yjs/AST `node.content`) and sanitized rich HTML (rendered in
 * Google Docs-style contentEditable blocks without raw `*` or `~~` markers).
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHref(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return '#';
}

export function markdownToRichHtml(md: string): string {
  if (!md) return '';
  let html = escapeHtml(md);

  // Inline code first so markers inside backticks aren't parsed as formatting
  html = html.replace(
    /`([^`\n]+)`/g,
    '<code class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.88em] text-primary">$1</code>'
  );

  // Links: [label](url)
  html = html.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_m, label: string, url: string) =>
      `<a href="${sanitizeHref(url)}" target="_blank" rel="noopener noreferrer" class="text-primary underline underline-offset-2">${label}</a>`
  );

  // Bold + Italic: ***text***
  html = html.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');

  // Bold: **text**
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');

  // Strikethrough: ~~text~~
  html = html.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');

  // Italic: *text*
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

  // Line breaks
  html = html.replace(/\n/g, '<br>');

  return html;
}

function serializeChildNodes(parent: Node): string {
  let out = '';
  const children = Array.from(parent.childNodes);

  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.textContent || '').replace(/\u00a0/g, ' ');
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') {
      out += '\n';
      continue;
    }

    const inner = serializeChildNodes(el);

    if (tag === 'STRONG' || tag === 'B') {
      out += inner ? `**${inner}**` : '';
    } else if (tag === 'EM' || tag === 'I') {
      out += inner ? `*${inner}*` : '';
    } else if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') {
      out += inner ? `~~${inner}~~` : '';
    } else if (tag === 'CODE') {
      out += inner ? `\`${inner}\`` : '';
    } else if (tag === 'A') {
      const href = el.getAttribute('href') || 'https://example.com';
      out += inner ? `[${inner}](${href})` : '';
    } else if (tag === 'DIV' || tag === 'P') {
      // contentEditable creates <div> or <p> on Enter
      if (out.length > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      out += inner;
    } else {
      out += inner;
    }
  }

  return out;
}

export function richElementToMarkdown(el: HTMLElement): string {
  // Remove trailing synthetic <br> that browsers insert at the end of empty/multiline contentEditable
  const raw = serializeChildNodes(el);
  return raw.replace(/\n$/, '');
}

// Rich Format: converts inline bold, italic, code, and links to markdown.
