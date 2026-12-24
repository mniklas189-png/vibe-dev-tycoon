// Single switch point for the UI language.
export { t, fmt } from '../i18n/de.js';

const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => map[c]);
