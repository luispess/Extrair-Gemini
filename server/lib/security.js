/**
 * security.js
 * Sanitization and path traversal prevention utilities.
 * Ensures all user-provided or inferred file paths remain securely contained within the session directory.
 */

import path from 'path';
import crypto from 'crypto';

/**
 * Sanitizes a file path to prevent directory traversal and filesystem attacks.
 * 
 * @param {string} inputPath - The raw file path or filename to sanitize.
 * @returns {string} - A clean, relative, safe file path.
 */
export function sanitizePath(inputPath) {
  if (!inputPath || typeof inputPath !== 'string') {
    return `file_${crypto.randomBytes(4).toString('hex')}.txt`;
  }

  // 1. Convert Windows backslashes to forward slashes
  let cleaned = inputPath.replace(/\\/g, '/');

  // 2. Reject dangerous patterns: directory traversal '..', absolute paths starting with '/', null bytes '\0', or Windows drive letters ':'
  if (
    cleaned.includes('..') ||
    cleaned.startsWith('/') ||
    cleaned.includes('\0') ||
    /^[a-zA-Z]:/.test(cleaned)
  ) {
    const randomName = crypto.randomBytes(4).toString('hex');
    return `file_${randomName}.txt`;
  }

  // 3. Remove forbidden filesystem characters (< > : " | ? * and control characters)
  cleaned = cleaned.replace(/[<>:"|?*\x00-\x1F\x7F]/g, '');

  // 4. Normalize multiple slashes into a single slash
  cleaned = cleaned.replace(/\/+/g, '/');

  // 5. Trim leading/trailing slashes or whitespace
  cleaned = cleaned.trim().replace(/^\/+/, '').replace(/\/+$/, '');

  // 6. Validate segment lengths (max 100 chars per segment) and total length (max 250 chars)
  const segments = cleaned.split('/');
  const validSegments = segments.map(seg => {
    if (seg.length > 100) {
      return seg.substring(0, 100);
    }
    return seg;
  });

  cleaned = validSegments.join('/');

  if (!cleaned || cleaned.length > 250 || cleaned === '.' || cleaned === '') {
    const randomName = crypto.randomBytes(4).toString('hex');
    return `file_${randomName}.txt`;
  }

  return cleaned;
}

/**
 * Safely resolves a user path against a session directory, throwing an error if path traversal is attempted.
 * 
 * @param {string} sessionDir - The absolute path of the session root directory.
 * @param {string} userPath - The relative file path requested by the user.
 * @returns {string} - The absolute safe file path.
 */
export function safeJoin(sessionDir, userPath) {
  const sanitized = sanitizePath(userPath);
  const resolvedBase = path.resolve(sessionDir);
  const resolvedTarget = path.resolve(resolvedBase, sanitized);

  // Ensure the target path is strictly inside the session base directory
  if (!resolvedTarget.startsWith(resolvedBase + path.sep) && resolvedTarget !== resolvedBase) {
    throw new Error('Security Error: Path traversal detected.');
  }

  return resolvedTarget;
}
