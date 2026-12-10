/**
 * zip.js
 * Generates compressed ZIP archives in memory from session directories using archiver.
 */

import * as archiverPkg from 'archiver';
import fs from 'fs';
import { getSessionDir } from './storage.js';

/**
 * Creates an archiver zip stream for a session.
 * Supports both archiver v8+ (named ZipArchive class) and v6/v7 (default factory function).
 *
 * @param {string} sessionId - The session UUID.
 * @returns {import('archiver').Archiver|null} - Archiver instance or null if session doesn't exist.
 */
export function createZipStream(sessionId) {
  const sessionDir = getSessionDir(sessionId);
  if (!fs.existsSync(sessionDir)) {
    return null;
  }

  let archive;
  if (typeof archiverPkg.ZipArchive === 'function') {
    archive = new archiverPkg.ZipArchive({
      zlib: { level: 9 }
    });
  } else if (typeof archiverPkg.default === 'function') {
    archive = archiverPkg.default('zip', {
      zlib: { level: 9 }
    });
  } else {
    throw new Error('Unsupported archiver module export format.');
  }

  // Append all files from the session directory, preserving folder structure
  archive.directory(sessionDir, false);

  return archive;
}
