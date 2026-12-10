/**
 * storage.js
 * Manages session directories, file persistence, retrieval, and automated cleanup of expired sessions.
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { safeJoin } from './security.js';

const BASE_DIR = path.join(os.tmpdir(), 'gemini-code-extractor');

// Ensure base storage directory exists
if (!fs.existsSync(BASE_DIR)) {
  fs.mkdirSync(BASE_DIR, { recursive: true });
}

/**
 * Creates a new isolated session directory with a UUID.
 * @returns {string} sessionId
 */
export function createSession() {
  const sessionId = uuidv4();
  const sessionDir = path.join(BASE_DIR, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });
  return sessionId;
}

/**
 * Gets the absolute path for a session directory.
 * @param {string} sessionId 
 * @returns {string}
 */
export function getSessionDir(sessionId) {
  // Validate sessionId format roughly (uuid)
  if (!sessionId || typeof sessionId !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(sessionId)) {
    throw new Error('Invalid session ID format');
  }
  return path.join(BASE_DIR, sessionId);
}

/**
 * Saves a file within a session using safe path resolution.
 * @param {string} sessionId 
 * @param {string} relativePath 
 * @param {string|Buffer} content 
 * @returns {string} absolute file path
 */
export function saveFile(sessionId, relativePath, content) {
  const sessionDir = getSessionDir(sessionId);
  if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true });
  }

  const absolutePath = safeJoin(sessionDir, relativePath);
  const dirName = path.dirname(absolutePath);
  
  if (!fs.existsSync(dirName)) {
    fs.mkdirSync(dirName, { recursive: true });
  }

  fs.writeFileSync(absolutePath, content, 'utf8');
  return absolutePath;
}

/**
 * Reads a file from a session.
 * @param {string} sessionId 
 * @param {string} relativePath 
 * @returns {Buffer|null}
 */
export function readFile(sessionId, relativePath) {
  try {
    const sessionDir = getSessionDir(sessionId);
    const absolutePath = safeJoin(sessionDir, relativePath);
    if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
      return fs.readFileSync(absolutePath);
    }
    return null;
  } catch (err) {
    return null;
  }
}

/**
 * Lists all files recursively within a session directory.
 * @param {string} sessionId 
 * @returns {Array<{path: string, size: number}>}
 */
export function listFiles(sessionId) {
  const sessionDir = getSessionDir(sessionId);
  if (!fs.existsSync(sessionDir)) {
    return [];
  }

  const results = [];

  function traverse(currentDir, currentRel = '') {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const relPath = currentRel ? path.join(currentRel, entry.name) : entry.name;
      const absPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        traverse(absPath, relPath);
      } else if (entry.isFile()) {
        const stats = fs.statSync(absPath);
        results.push({
          path: relPath.replace(/\\/g, '/'),
          size: stats.size
        });
      }
    }
  }

  traverse(sessionDir);
  return results;
}

/**
 * Removes a session directory recursively.
 * @param {string} sessionId 
 * @returns {boolean}
 */
export function deleteSession(sessionId) {
  try {
    const sessionDir = getSessionDir(sessionId);
    if (fs.existsSync(sessionDir)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
      return true;
    }
    return false;
  } catch (err) {
    return false;
  }
}

/**
 * Cleanup expired sessions older than 2 hours.
 */
function cleanupOldSessions() {
  try {
    if (!fs.existsSync(BASE_DIR)) return;
    const now = Date.now();
    const TWO_HOURS = 2 * 60 * 60 * 1000;
    const entries = fs.readdirSync(BASE_DIR, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const dirPath = path.join(BASE_DIR, entry.name);
        const stats = fs.statSync(dirPath);
        if (now - stats.mtimeMs > TWO_HOURS) {
          fs.rmSync(dirPath, { recursive: true, force: true });
        }
      }
    }
  } catch (err) {
    console.error('Error during session cleanup:', err.message);
  }
}

// Run cleanup on startup and every 1 hour (unref so it doesn't block process exit)
cleanupOldSessions();
const cleanupInterval = setInterval(cleanupOldSessions, 60 * 60 * 1000);
cleanupInterval.unref();
