const ALLOWED_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'ul', 'ol', 'li',
  'b', 'strong', 'i', 'em', 'u', 's', 'del',
  'blockquote', 'code', 'pre',
  'span', 'div', 'a',
]);

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function sanitizeExternalUrl(rawUrl?: string | null, allowMailto: boolean = false): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Reject control characters and whitespace obfuscation tricks in scheme
  const normalized = trimmed.replace(/[\u0000-\u0020]+/g, '');
  if (/^(javascript|vbscript|data):/i.test(normalized)) {
    return '';
  }

  // If user omitted protocol for common domain inputs (e.g. linkedin.com/in/...)
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !trimmed.startsWith('/')) {
    trimmed = `https://${trimmed}`;
  }

  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'http:' || protocol === 'https:') {
      return parsed.href;
    }
    if (allowMailto && protocol === 'mailto:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeHtml(dirtyHtml?: string | null): string {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') return '';

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return dirtyHtml
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, 'text/html');

  const sanitizeNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    // Completely drop dangerous elements and their contents
    if (['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'select', 'meta', 'link', 'base'].includes(tag)) {
      return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      // Unwrap disallowed formatting tags while keeping sanitized children
      const fragment = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleanChild = sanitizeNode(child);
        if (cleanChild) fragment.appendChild(cleanChild);
      });
      return fragment;
    }

    const cleanEl = document.createElement(tag);

    if (tag === 'a') {
      const safeHref = sanitizeExternalUrl(el.getAttribute('href'), true);
      if (safeHref) {
        cleanEl.setAttribute('href', safeHref);
        cleanEl.setAttribute('target', '_blank');
        cleanEl.setAttribute('rel', 'noopener noreferrer');
      }
    }

    el.childNodes.forEach((child) => {
      const cleanChild = sanitizeNode(child);
      if (cleanChild) cleanEl.appendChild(cleanChild);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  doc.body.childNodes.forEach((child) => {
    const cleanChild = sanitizeNode(child);
    if (cleanChild) container.appendChild(cleanChild);
  });

  return container.innerHTML;
}
