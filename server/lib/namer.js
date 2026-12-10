/**
 * namer.js
 * Motor heurístico de resolução de nomes e caminhos de arquivos.
 * Determina o caminho relativo e extensão mais precisos analisando:
 * 1. Nome explícito (atributos HTML data-filename/title)
 * 2. Frases em linguagem natural no parágrafo anterior ("Aqui está o arquivo X", "No arquivo Y", "Crie o arquivo Z")
 * 3. Caminhos completos/relativos no contexto anterior (ex: src/components/Button.tsx, app.py, index.html)
 * 4. Comentário de caminho na primeira linha do próprio código (ex: // src/App.jsx)
 * 5. Inferência por linguagem declarada e heurísticas de conteúdo
 */

// Mapeamento de linguagens declaradas para extensões padrão
const LANGUAGE_EXTENSIONS = {
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  python: 'py',
  py: 'py',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  json: 'json',
  markdown: 'md',
  md: 'md',
  sh: 'sh',
  bash: 'sh',
  shell: 'sh',
  zsh: 'sh',
  yaml: 'yml',
  yml: 'yml',
  sql: 'sql',
  java: 'java',
  go: 'go',
  rust: 'rs',
  rs: 'rs',
  php: 'php',
  ruby: 'rb',
  rb: 'rb',
  kotlin: 'kt',
  kt: 'kt',
  swift: 'swift',
  c: 'c',
  cpp: 'cpp',
  h: 'h',
  hpp: 'hpp',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
  xml: 'xml',
  env: 'env',
  toml: 'toml',
  ini: 'ini',
  dockerfile: 'Dockerfile'
};

// Lista de extensões conhecidas para validação na regex expandida
const KNOWN_EXTENSIONS =
  'jsx?|tsx?|mjs|cjs|py|html?|css|scss|sass|less|json|md|mdx|sh|bash|zsh|ya?ml|sql|java|go|rs|php|rb|kt|kts|swift|c|cpp|cc|h|hpp|vue|svelte|astro|xml|svg|env|toml|ini|conf|lock|txt|prisma|graphql|gql';

/**
 * Normaliza um caminho candidato removendo pontuação sobrando e prefixos como "./".
 */
function cleanCandidatePath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let cleaned = rawPath.trim();
  // Remove crases, aspas, asteriscos de markdown (**arquivo**), dois pontos ou parênteses nas bordas
  cleaned = cleaned.replace(/^[`"'*([\s]+|[`"')\]*:.,;\s]+$/g, '');
  // Remove prefixo "./" para manter caminhos relativos limpos (ex: ./src/App.jsx -> src/App.jsx)
  cleaned = cleaned.replace(/^\.\//, '');
  return cleaned || null;
}

/**
 * Extrai o parágrafo anterior completo (ou toda a janela de contexto recebida)
 * garantindo que menções mais distantes no mesmo parágrafo também sejam consideradas.
 */
function getSearchableContext(contextBefore) {
  if (!contextBefore || typeof contextBefore !== 'string') return '';
  // Mantém até os últimos 2000 caracteres ou último parágrafo completo
  const trimmed = contextBefore.trimEnd();
  if (trimmed.length <= 2000) return trimmed;
  return trimmed.slice(-2000);
}

/**
 * Resolve o caminho relativo final para um bloco de código extraído.
 *
 * @param {Object} options
 * @param {string} options.contextBefore - Texto/parágrafo anterior ao bloco de código.
 * @param {string} options.language - Linguagem declarada no bloco.
 * @param {string} options.code - Código-fonte bruto.
 * @param {number} options.index - Índice do bloco (para fallback).
 * @param {string} [options.explicitFilename] - Nome explícito (ex: data-filename).
 * @returns {string} - Caminho relativo (ex: "src/components/Button.tsx").
 */
export function resolveFilename({
  contextBefore = '',
  language = 'text',
  code = '',
  index = 0,
  explicitFilename = ''
}) {
  // Passo 1: Nome explícito vindo de atributos HTML tem prioridade máxima
  if (explicitFilename && typeof explicitFilename === 'string' && explicitFilename.trim().length > 0) {
    return cleanCandidatePath(explicitFilename) || explicitFilename.trim();
  }

  const cleanLang = (language || 'text').toLowerCase().trim();
  const searchableContext = getSearchableContext(contextBefore);
  let candidatePath = null;

  // Passo 2: Busca por frases explícitas em português e inglês no parágrafo/linhas anteriores.
  // Exemplos:
  // - "Aqui está o arquivo src/components/Button.tsx"
  // - "No arquivo `server/index.js`"
  // - "Crie o arquivo app.py"
  // - "Arquivo: index.html"
  const phraseRegex = new RegExp(
    `(?:aqui\\s+est[aá]\\s+(?:o\\s+)?(?:c[oó]digo\\s+(?:do|de)\\s+)?(?:arquivo\\s+)?|no\\s+arquivo\\s+|em\\s+arquivo\\s+|crie\\s+(?:o\\s+)?arquivo\\s+|criando\\s+(?:o\\s+)?arquivo\\s+|salve\\s+(?:em|como)\\s+|arquivo\\s*:?\\s+|here\\s+is\\s+(?:the\\s+)?(?:file\\s+)?|in\\s+(?:the\\s+)?file\\s+|create\\s+(?:the\\s+)?(?:file\\s+)?|save\\s+(?:to|as)\\s+|file\\s*:?\\s+)[\`"']*(\\.?\\/?(?:[\\w.-]+\\/)*[\\w.-]+\\.(?:${KNOWN_EXTENSIONS}))[\`"']*`,
    'gi'
  );

  let phraseMatch;
  let lastPhraseMatch = null;
  while ((phraseMatch = phraseRegex.exec(searchableContext)) !== null) {
    lastPhraseMatch = phraseMatch[1];
  }

  if (lastPhraseMatch) {
    candidatePath = cleanCandidatePath(lastPhraseMatch);
  }

  // Passo 3: Regex expandida de caminhos no contexto anterior completo (parágrafo anterior + linhas imediatas).
  // Captura caminhos como "src/components/Button.tsx", "./app.py", "index.html", "server/lib/parser.js"
  if (!candidatePath) {
    const pathRegex = new RegExp(
      `(?:^|[\\s\`"'*(\\[>])(\\.?\\/?(?:[\\w.-]+\\/)*[\\w.-]+\\.(?:${KNOWN_EXTENSIONS}))(?=$|[\\s\`"'*)\\],:;!?])`,
      'gi'
    );

    let match;
    let lastMatch = null;
    while ((match = pathRegex.exec(searchableContext)) !== null) {
      lastMatch = match[1];
    }

    if (lastMatch) {
      candidatePath = cleanCandidatePath(lastMatch);
    }
  }

  // Passo 4: Verifica se as primeiras 2 linhas do próprio código contêm um comentário com o caminho do arquivo
  // Ex: "// src/components/Button.tsx", "# app.py", "<!-- index.html -->"
  if (!candidatePath && code) {
    const firstLines = code.split(/\r?\n/).slice(0, 2).join('\n');
    const commentPathRegex = new RegExp(
      `(?:\\/\\/|#|<!--|/\\*)\\s*(?:file:\\s*|arquivo:\\s*)?(\\.?\\/?(?:[\\w.-]+\\/)*[\\w.-]+\\.(?:${KNOWN_EXTENSIONS}))\\s*(?:-->|\\*/)?`,
      'i'
    );
    const commentMatch = firstLines.match(commentPathRegex);
    if (commentMatch && commentMatch[1]) {
      candidatePath = cleanCandidatePath(commentMatch[1]);
    }
  }

  // Passo 5: Inferir extensão pela linguagem declarada quando necessário
  let inferredExt = LANGUAGE_EXTENSIONS[cleanLang] || 'txt';

  // Passo 6: Heurísticas de conteúdo para refinar a extensão
  const trimmedCode = (code || '').trim();

  if (
    trimmedCode.includes('import React') ||
    trimmedCode.includes('from "react"') ||
    trimmedCode.includes("from 'react'") ||
    /return\s*\(\s*<[A-Z]/.test(trimmedCode) ||
    /<\/[a-zA-Z]+>/.test(trimmedCode)
  ) {
    if (cleanLang === 'javascript' || cleanLang === 'js' || cleanLang === 'text') {
      inferredExt = 'jsx';
    } else if (cleanLang === 'typescript' || cleanLang === 'ts') {
      inferredExt = 'tsx';
    }
  }

  if (
    (trimmedCode.startsWith('{') && trimmedCode.endsWith('}')) ||
    (trimmedCode.startsWith('[') && trimmedCode.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmedCode);
      inferredExt = 'json';
    } catch {
      // Não é JSON válido
    }
  }

  if (trimmedCode.startsWith('<!DOCTYPE') || trimmedCode.startsWith('<html')) {
    inferredExt = 'html';
  }

  if (trimmedCode.startsWith('@import') || /^[a-zA-Z0-9#._,\s]+\s*\{[\s\S]*\}/.test(trimmedCode)) {
    if (cleanLang === 'text' || cleanLang === 'css') {
      inferredExt = 'css';
    }
  }

  if (/^\s*def\s+\w+\s*\(/.test(trimmedCode) || /^\s*from\s+\w+\s+import\s+/.test(trimmedCode)) {
    if (cleanLang === 'text') {
      inferredExt = 'py';
    }
  }

  // Passo 7: Montar caminho final preservando pasta e nome encontrados
  if (candidatePath) {
    const extMatch = candidatePath.match(/\.([a-zA-Z0-9]+)$/);
    if (!extMatch && inferredExt !== 'txt') {
      candidatePath = `${candidatePath}.${inferredExt}`;
    }
    return candidatePath;
  }

  // Passo 8: Fallback padrão se nenhum nome foi encontrado no contexto
  const fallbackBase = cleanLang && cleanLang !== 'text' ? cleanLang : 'file';
  return `src/${fallbackBase}_${index + 1}.${inferredExt}`;
}
