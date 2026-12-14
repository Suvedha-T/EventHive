/**
 * Escape special regex characters to prevent ReDoS / NoSQL injection via $regex
 */
const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { escapeRegex };
