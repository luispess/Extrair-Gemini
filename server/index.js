/**
 * index.js
 * Express server for Gemini Code Extractor backend.
 * Provides REST endpoints for text extraction, link scraping, file downloading, ZIP exports, and session management.
 */

import express from 'express';
import cors from 'cors';
import axios from 'axios';
import http from 'http';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import { createSession, saveFile, readFile, listFiles, deleteSession } from './lib/storage.js';
import { extractFromText, extractFromHtml } from './lib/parser.js';
import { resolveFilename } from './lib/namer.js';
import { sanitizePath } from './lib/security.js';
import { createZipStream } from './lib/zip.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Agentes HTTP/HTTPS com maxHeaderSize aumentado para 64KB (corrige "Parse Error: Header overflow" em respostas do Google)
const httpAgent = new http.Agent({ maxHeaderSize: 65536 });
const httpsAgent = new https.Agent({ maxHeaderSize: 65536 });

// Helper to determine content type by extension
function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html':
    case '.htm': return 'text/html; charset=utf-8';
    case '.js':
    case '.jsx': return 'application/javascript; charset=utf-8';
    case '.ts':
    case '.tsx': return 'application/typescript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.md': return 'text/markdown; charset=utf-8';
    case '.py': return 'text/x-python; charset=utf-8';
    case '.sh':
    case '.bash': return 'application/x-sh; charset=utf-8';
    case '.svg': return 'image/svg+xml';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    default: return 'text/plain; charset=utf-8';
  }
}

function firstERR_isNetwork(err) {
  return (
    err.code === 'ECONNRESET' ||
    err.code === 'ETIMEDOUT' ||
    err.code === 'ENOTFOUND' ||
    err.code === 'EAI_AGAIN'
  );
}

export function registerApiRoutes(app) {
  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  /**
   * POST /api/extract/text
   * Body: { "text": "conversation text..." }
   */
  app.post('/api/extract/text', async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Missing or invalid "text" field in request body.' });
      }

      const rawBlocks = extractFromText(text);

      // Log de debug solicitado: quantidade de blocos e amostra dos primeiros 200 chars se 0
      console.log(`[extract/text] Blocos encontrados: ${rawBlocks.length}`);
      if (rawBlocks.length === 0) {
        console.log('[extract/text] Primeiros 200 caracteres recebidos:', text.slice(0, 200));
        return res.status(400).json({ error: 'Nenhum bloco de código encontrado no texto fornecido.' });
      }

      const sessionId = createSession();
      const filesMap = new Map(); // path -> file info
      const warnings = [];

      rawBlocks.forEach((block, index) => {
        const resolvedPath = sanitizePath(
          resolveFilename({
            contextBefore: block.contextBefore,
            language: block.language,
            code: block.code,
            index,
            explicitFilename: block.explicitFilename || ''
          })
        );

        if (filesMap.has(resolvedPath)) {
          warnings.push(`Arquivo ${resolvedPath} duplicado, versão mais recente usada.`);
        }

        saveFile(sessionId, resolvedPath, block.code);

        // Generate preview (first 15 lines)
        const lines = block.code.split(/\r?\n/);
        const preview = lines.slice(0, 15).join('\n');
        const stats = Buffer.byteLength(block.code, 'utf8');

        filesMap.set(resolvedPath, {
          path: resolvedPath,
          language: block.language,
          size: stats,
          preview
        });
      });

      const files = Array.from(filesMap.values());

      return res.json({
        sessionId,
        files,
        warnings
      });
    } catch (err) {
      console.error('Error in /api/extract/text:', err);
      return res.status(500).json({ error: err.message || 'Internal server error during text extraction.' });
    }
  });

  /**
   * POST /api/extract/link
   * Body: { "links": ["https://share.gemini.google/..."] }
   */
  app.post('/api/extract/link', async (req, res) => {
    try {
      const { links } = req.body;
      if (!Array.isArray(links) || links.length === 0) {
        return res.status(400).json({ error: 'Missing or invalid "links" array in request body.' });
      }

      const sessionId = createSession();
      const allFilesMap = new Map();
      const warnings = [];
      const errors = [];

      // Process links in parallel with Promise.allSettled
      const results = await Promise.allSettled(
        links.map(async (linkUrl) => {
          if (!linkUrl || typeof linkUrl !== 'string') {
            throw new Error('Invalid URL format');
          }

          let htmlContent = '';
          let fetchSuccess = false;

          // Fetch com timeout de 20s, User-Agent real e agents com maxHeaderSize=65536 contra Header overflow
          const fetchConfig = {
            timeout: 20000,
            httpAgent,
            httpsAgent,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            }
          };

          try {
            const response = await axios.get(linkUrl, fetchConfig);
            htmlContent = response.data;
            fetchSuccess = true;
          } catch (firstErr) {
            // Retry 1x on network/timeout failure (not on 4xx client errors)
            const status = firstErr.response?.status;
            if (!status || status >= 500 || firstERR_isNetwork(firstErr)) {
              try {
                const retryResponse = await axios.get(linkUrl, fetchConfig);
                htmlContent = retryResponse.data;
                fetchSuccess = true;
              } catch (retryErr) {
                throw { linkUrl, err: retryErr };
              }
            } else {
              throw { linkUrl, err: firstErr };
            }
          }

          if (!fetchSuccess || !htmlContent) {
            throw { linkUrl, err: new Error('Failed to fetch page content.') };
          }

          const blocks = extractFromHtml(htmlContent);
          if (blocks.length === 0) {
            return {
              link: linkUrl,
              status: 'no_blocks_found',
              message: 'Não foi possível extrair código deste link. Copie a conversa e cole na aba "Colar conversa".'
            };
          }

          return { link: linkUrl, blocks };
        })
      );

      results.forEach((result) => {
        if (result.status === 'rejected') {
          const reason = result.reason;
          const failedLink = reason?.linkUrl || 'unknown';
          const errObj = reason?.err || reason;
          errors.push({
            link: failedLink,
            status: 'fetch_error',
            message: errObj?.message || 'Erro ao carregar link.'
          });
        } else {
          const val = result.value;
          if (val.status === 'no_blocks_found') {
            errors.push({
              link: val.link,
              status: val.status,
              message: val.message
            });
          } else if (val.blocks) {
            val.blocks.forEach((block, idx) => {
              const resolvedPath = sanitizePath(
                resolveFilename({
                  contextBefore: block.contextBefore,
                  language: block.language,
                  code: block.code,
                  index: idx,
                  explicitFilename: block.explicitFilename || ''
                })
              );

              if (allFilesMap.has(resolvedPath)) {
                warnings.push(`Arquivo ${resolvedPath} duplicado, versão mais recente usada.`);
              }

              saveFile(sessionId, resolvedPath, block.code);

              const lines = block.code.split(/\r?\n/);
              const preview = lines.slice(0, 15).join('\n');
              const stats = Buffer.byteLength(block.code, 'utf8');

              allFilesMap.set(resolvedPath, {
                path: resolvedPath,
                language: block.language,
                size: stats,
                preview
              });
            });
          }
        }
      });

      const files = Array.from(allFilesMap.values());

      return res.json({
        sessionId,
        files,
        warnings,
        errors
      });
    } catch (err) {
      console.error('Error in /api/extract/link:', err);
      return res.status(500).json({ error: err.message || 'Internal server error during link extraction.' });
    }
  });

  /**
   * GET /api/download/:sessionId/*filepath
   * Serves individual file with Content-Disposition attachment.
   */
  app.get('/api/download/:sessionId/:filepath(*)', (req, res) => {
    try {
      const { sessionId, filepath } = req.params;
      if (!sessionId || !filepath) {
        return res.status(400).json({ error: 'Missing sessionId or filepath.' });
      }

      const fileBuffer = readFile(sessionId, filepath);
      if (!fileBuffer) {
        return res.status(404).json({ error: 'Arquivo não encontrado.' });
      }

      const basename = path.basename(filepath);
      const contentType = getContentType(filepath);

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${basename}"`);
      return res.send(fileBuffer);
    } catch (err) {
      console.error('Error in /api/download:', err);
      return res.status(500).json({ error: err.message || 'Erro ao baixar arquivo.' });
    }
  });

  /**
   * GET /api/zip/:sessionId
   * Generates and streams ZIP archive in memory.
   */
  app.get('/api/zip/:sessionId', (req, res) => {
    try {
      const { sessionId } = req.params;
      const sessionFiles = listFiles(sessionId);

      if (sessionFiles.length === 0) {
        return res.status(404).json({ error: 'Sessão não encontrada ou vazia.' });
      }

      const archive = createZipStream(sessionId);
      if (!archive) {
        return res.status(404).json({ error: 'Erro ao gerar arquivo ZIP para esta sessão.' });
      }

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="gemini-code-${sessionId}.zip"`);

      archive.on('error', (err) => {
        console.error('Archive error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Erro na compactação do ZIP.' });
        }
      });

      archive.pipe(res);
      archive.finalize();
    } catch (err) {
      console.error('Error in /api/zip:', err);
      if (!res.headersSent) {
        return res.status(500).json({ error: err.message || 'Erro ao gerar ZIP.' });
      }
    }
  });

  /**
   * DELETE /api/session/:sessionId
   * Removes session folder recursively.
   */
  app.delete('/api/session/:sessionId', (req, res) => {
    try {
      const { sessionId } = req.params;
      const success = deleteSession(sessionId);
      if (!success) {
        return res.status(404).json({ error: 'Sessão não encontrada.' });
      }
      return res.status(204).send();
    } catch (err) {
      console.error('Error in DELETE /api/session:', err);
      return res.status(500).json({ error: err.message || 'Erro ao remover sessão.' });
    }
  });

  /**
   * GET /api/health
   * Returns status ok and uptime.
   */
  app.get('/api/health', (req, res) => {
    return res.json({
      status: 'ok',
      uptime: process.uptime()
    });
  });
}

// Start standalone server only when executed directly (node server/index.js)
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const app = express();
  const PORT = process.env.PORT || 3001;
  registerApiRoutes(app);

  app.listen(PORT, () => {
    console.log(`Gemini Code Extractor backend running on port ${PORT}`);
  });
}
