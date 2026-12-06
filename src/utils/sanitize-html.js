import DOMPurify from 'dompurify';

const TAFSIR_CONFIG = {
    ALLOWED_TAGS: [
        'a', 'b', 'blockquote', 'br', 'code', 'div', 'em', 'h1', 'h2', 'h3', 'h4',
        'hr', 'i', 'li', 'ol', 'p', 'small', 'span', 'strong', 'sub', 'sup', 'u', 'ul'
    ],
    ALLOWED_ATTR: ['class', 'dir', 'href', 'title'],
};

const MUSHAF_CONFIG = {
    ALLOWED_TAGS: ['br', 'span'],
    ALLOWED_ATTR: ['aria-label', 'class', 'dir'],
};

const mushafSanitizationCache = new Map();

export const sanitizeTafsirHtml = (html) =>
    DOMPurify.sanitize(String(html || ''), TAFSIR_CONFIG);

export const sanitizeMushafHtml = (html) => {
    const source = String(html || '');
    const cached = mushafSanitizationCache.get(source);
    if (cached !== undefined) return cached;

    const sanitized = DOMPurify.sanitize(source, MUSHAF_CONFIG);
    if (mushafSanitizationCache.size >= 2000) {
        mushafSanitizationCache.delete(mushafSanitizationCache.keys().next().value);
    }
    mushafSanitizationCache.set(source, sanitized);
    return sanitized;
};
