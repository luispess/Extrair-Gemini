/**
 * parser.js
 * Extrai blocos de código de texto bruto (Markdown, HTML colado ou texto copiado direto da tela)
 * e páginas HTML remotas, preservando a indentação original e capturando um contexto amplo
 * do parágrafo anterior para resolução precisa do caminho/nome do arquivo.
 */

import * as cheerio from 'cheerio';
import { resolveFilename } from './namer.js';

const CONTEXT_WINDOW_CHARS = 1500;

/**
 * Captura o contexto anterior ao bloco de código (incluindo o parágrafo anterior completo
 * e até CONTEXT_WINDOW_CHARS caracteres).
 */
function capturePrecedingContext(text, startIndex) {
  const start = Math.max(0, startIndex - CONTEXT_WINDOW_CHARS);
  return text.substring(start, startIndex);
}

/**
 * Verifica se uma linha tem características fortes de código-fonte.
 * Usado pela heurística de fallback quando o usuário cola texto sem crases (```).
 */
function isLikelyCodeLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // Ignora marcadores típicos de lista em prose (ex: "- item", "* item") se não parecer código
  if (/^[-*]\s+[A-ZÁÉÍÓÚÀÂÊÔÃÕÇ]/.test(trimmed) && !/[{};=()]/.test(trimmed)) {
    return false;
  }

  // 1. Indentação com 4+ espaços ou tab (comum em blocos copiados da UI)
  if (/^(\t| {4,})\S/.test(line)) {
    return true;
  }

  // 2. Palavras-chave e padrões sintáticos explícitos
  const codePatterns = [
    /^(?:import|export|from|const|let|var|function|async\s+function|class|interface|type|enum|def|return|if|else|elif|for|while|switch|case|try|catch|finally|throw|raise|package|using|include|#include)\b/,
    /^(?:public|private|protected|static|final|void)\b/,
    /^<(?:!DOCTYPE|html|head|body|div|span|main|section|header|footer|form|input|button|script|style|link|meta|template)\b/i,
    /^<\/[a-zA-Z][\w-]*>$/,
    /^@\w+/,
    /^(?:SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE|ALTER\s+TABLE)\b/i,
    /[{};]\s*$/,
    /^\s*[})\]]+[;,]?$/,
    /=>/,
    /\bconsole\.(?:log|error|warn)\b/,
    /\brequire\s*\(/,
    /\bmodule\.exports\b/,
    /^(?:\/\/|\/\*|\*\/|<!--)/
  ];

  if (codePatterns.some((regex) => regex.test(trimmed))) {
    return true;
  }

  // 3. Presença combinada de chaves { e } ou atribuições típicas de código (ex: "x = ...")
  if ((trimmed.includes('{') || trimmed.includes('}')) && /[a-zA-Z0-9_()=]/.test(trimmed)) {
    return true;
  }

  if (/^[a-zA-Z_$][\w$.[\]]*\s*=\s*[^=]/.test(trimmed) && !/\s{2,}/.test(trimmed)) {
    return true;
  }

  return false;
}

/**
 * Tenta inferir a linguagem quando um bloco sem crases é extraído pela heurística de linhas,
 * olhando também se a linha imediatamente anterior é apenas um rótulo de linguagem da UI do Gemini.
 */
function inferLanguageFromHintOrCode(precedingLines, code) {
  const lastNonEmpty = [...precedingLines]
    .reverse()
    .find((l) => l.trim().length > 0)
    ?.trim()
    .toLowerCase();

  const knownLabels = new Set([
    'javascript', 'js', 'jsx', 'typescript', 'ts', 'tsx',
    'python', 'py', 'html', 'css', 'scss', 'json',
    'bash', 'sh', 'shell', 'sql', 'yaml', 'yml', 'markdown', 'md'
  ]);

  if (lastNonEmpty && knownLabels.has(lastNonEmpty)) {
    return lastNonEmpty;
  }

  const trimmed = code.trim();
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) return 'html';
  if (trimmed.includes('import React') || /return\s*\(\s*<[A-Z]/.test(trimmed)) return 'jsx';
  if (/^\s*(?:def|from\s+\w+\s+import)\b/m.test(trimmed)) return 'python';
  if (/^\s*(?:import|export|const|function)\b/m.test(trimmed)) return 'javascript';
  return 'text';
}

/**
 * Fallback heurístico para texto colado diretamente da tela do navegador (sem ```).
 * Identifica sequências de 5 ou mais linhas seguidas que parecem código e captura
 * as 3 linhas anteriores (+ parágrafo) para resolução de nome/pasta via namer.js.
 */
function extractHeuristicBlocksFromLines(text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];

  let i = 0;
  while (i < lines.length) {
    if (!isLikelyCodeLine(lines[i])) {
      i++;
      continue;
    }

    const startLineIdx = i;
    let codeLineCount = 0;
    let endLineIdx = i;

    while (i < lines.length) {
      if (isLikelyCodeLine(lines[i])) {
        codeLineCount++;
        endLineIdx = i;
        i++;
      } else if (lines[i].trim() === '') {
        // Permite até 1 linha em branco dentro do bloco se a próxima linha continuar sendo código
        const nextLine = lines[i + 1];
        if (nextLine !== undefined && isLikelyCodeLine(nextLine)) {
          i++;
        } else {
          break;
        }
      } else {
        break;
      }
    }

    // Exige sequência mínima de 5 linhas de código para evitar falsos positivos em prosa
    if (codeLineCount >= 5) {
      const code = lines.slice(startLineIdx, endLineIdx + 1).join('\n');

      // Captura as 3 linhas imediatamente anteriores ao bloco (conforme especificação)
      // e também amplia para o parágrafo anterior para melhorar a detecção no namer.js
      const threeLinesStart = Math.max(0, startLineIdx - 3);
      const immediateThreeLines = lines.slice(threeLinesStart, startLineIdx);

      const paragraphStart = Math.max(0, startLineIdx - 15);
      const broaderContext = lines.slice(paragraphStart, startLineIdx).join('\n');
      const contextBefore = broaderContext || immediateThreeLines.join('\n');

      const language = inferLanguageFromHintOrCode(immediateThreeLines, code);

      // Usa a heurística do namer.js para validar/sugerir o caminho ainda na extração
      const suggestedPath = resolveFilename({
        contextBefore: immediateThreeLines.join('\n') + '\n' + contextBefore,
        language,
        code,
        index: blocks.length
      });

      blocks.push({
        language,
        code,
        contextBefore,
        suggestedPath
      });

      if (blocks.length >= 500) break;
    }
  }

  return blocks;
}

/**
 * Extrai blocos de código de uma conversa colada em texto.
 * Ordem de tentativa:
 * 1. Blocos Markdown (```lang ... ```)
 * 2. Blocos HTML (<pre><code>...</code></pre>)
 * 3. Fallback heurístico por análise de linhas (para texto colado direto da tela sem crases)
 *
 * @param {string} text - Texto bruto da conversa.
 * @returns {Array<{language: string, code: string, contextBefore: string, suggestedPath?: string}>}
 */
export function extractFromText(text) {
  if (!text || typeof text !== 'string') return [];

  const blocks = [];
  // Regex Markdown:
  // /```(\w+)?\r?\n([\s\S]*?)```/g
  const markdownRegex = /```(\w+)?\r?\n([\s\S]*?)```/g;

  let match;
  while ((match = markdownRegex.exec(text)) !== null) {
    const language = match[1] ? match[1].toLowerCase().trim() : 'text';
    const code = match[2];

    // Captura janela ampla anterior ao bloco (cobrindo o parágrafo anterior completo)
    const contextBefore = capturePrecedingContext(text, match.index);

    if (code && code.trim().length > 0) {
      blocks.push({
        language,
        code, // Preserva indentação original
        contextBefore
      });
    }

    if (blocks.length >= 500) break;
  }

  if (blocks.length > 0) {
    return blocks;
  }

  // Fallback 1: HTML colado com <pre> ou <code>
  if (text.includes('<pre>') || text.includes('<code>')) {
    const htmlBlocks = extractFromHtml(text);
    if (htmlBlocks.length > 0) {
      return htmlBlocks;
    }
  }

  // Fallback 2: Heurística de linhas para texto copiado direto da tela sem crases (```)
  return extractHeuristicBlocksFromLines(text);
}

/**
 * Extrai blocos de código de conteúdo HTML usando Cheerio.
 *
 * @param {string} html - String HTML.
 * @returns {Array<{language: string, code: string, contextBefore: string, explicitFilename?: string}>}
 */
export function extractFromHtml(html) {
  if (!html || typeof html !== 'string') return [];

  const $ = cheerio.load(html);
  const blocks = [];

  const selectors = [
    'pre code',
    '[class*="code-block"]',
    '[data-test-id*="code"]'
  ];

  const processedElements = new Set();

  for (const selector of selectors) {
    $(selector).each((_, el) => {
      if (blocks.length >= 500) return false;
      if (processedElements.has(el)) return;
      processedElements.add(el);

      const $el = $(el);
      const code = $el.text();

      if (!code || code.trim().length === 0) return;

      // Extrai linguagem da classe CSS (ex: language-javascript, lang-python)
      let language = 'text';
      const className = $el.attr('class') || $el.parent().attr('class') || '';
      const langMatch = className.match(/(?:language-|lang-)(\w+)/i);
      if (langMatch) {
        language = langMatch[1].toLowerCase();
      }

      // Verifica atributos explícitos de filename se existirem no HTML
      const explicitFilename =
        $el.attr('data-filename') ||
        $el.parent().attr('data-filename') ||
        $el.attr('title') ||
        '';

      // Coleta contexto dos irmãos anteriores / container pai (até 1500 chars)
      const prevSiblingText = $el.parent().prevAll().slice(0, 3).text() || '';
      const parentText = $el.parent().text() || '';
      const contextBefore = `${prevSiblingText}\n${parentText}`.slice(-CONTEXT_WINDOW_CHARS);

      blocks.push({
        language,
        code,
        contextBefore,
        explicitFilename
      });
    });

    if (blocks.length >= 500) break;
  }

  return blocks;
}
