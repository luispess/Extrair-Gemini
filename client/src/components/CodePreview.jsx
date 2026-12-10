import { useEffect, useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Download, FileCode2, AlertCircle, ArrowLeft } from 'lucide-react';
import { downloadFile, fetchFileContent } from '../api.js';
import { Spinner } from './Spinner.jsx';

/**
 * Normaliza identificadores de linguagem/extensão para os nomes aceitos pelo Prism.
 */
function normalizePrismLanguage(lang, filePath = '') {
  const raw = (lang || '').toLowerCase().trim();
  const ext = filePath.includes('.') ? filePath.split('.').pop().toLowerCase() : '';
  const key = raw && raw !== 'text' ? raw : ext;

  const map = {
    js: 'javascript',
    javascript: 'javascript',
    jsx: 'jsx',
    ts: 'typescript',
    typescript: 'typescript',
    tsx: 'tsx',
    py: 'python',
    python: 'python',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'scss',
    sass: 'sass',
    json: 'json',
    md: 'markdown',
    markdown: 'markdown',
    sh: 'bash',
    bash: 'bash',
    shell: 'bash',
    zsh: 'bash',
    yml: 'yaml',
    yaml: 'yaml',
    sql: 'sql',
    xml: 'xml',
    svg: 'xml',
    rs: 'rust',
    rust: 'rust',
    go: 'go',
    java: 'java',
    php: 'php',
    rb: 'ruby',
    ruby: 'ruby',
    cpp: 'cpp',
    c: 'c',
  };

  return map[key] || 'text';
}

function formatSizeKb(bytes) {
  const value = (Number(bytes) || 0) / 1024;
  return `${value < 0.01 && bytes > 0 ? '0.01' : value.toFixed(2)} KB`;
}

export function CodePreview({
  sessionId,
  file,
  onBackMobile,
  onSessionExpired,
  onNewExtraction,
}) {
  const [fullCode, setFullCode] = useState('');
  const [loadingCode, setLoadingCode] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isExpired404, setIsExpired404] = useState(false);

  useEffect(() => {
    if (!file || !sessionId) {
      setFullCode('');
      setLoadError(null);
      setIsExpired404(false);
      return;
    }

    let cancelled = false;
    setLoadingCode(true);
    setLoadError(null);
    setIsExpired404(false);

    // Busca o conteúdo integral do arquivo no backend (fundamental para sessões restauradas do localStorage)
    fetchFileContent(sessionId, file.path).then((res) => {
      if (cancelled) return;
      setLoadingCode(false);

      if (res.ok) {
        setFullCode(res.data ?? '');
        return;
      }

      if (res.status === 404) {
        setIsExpired404(true);
        setLoadError(
          'Esta sessão expirou no servidor (sessões temporárias são removidas automaticamente). Faça uma nova extração.'
        );
        if (onSessionExpired) onSessionExpired();
      } else {
        setLoadError(res.error || 'Não foi possível carregar o conteúdo do arquivo.');
      }

      // Fallback visual caso ainda exista preview em memória
      setFullCode(file.preview || '');
    });

    return () => {
      cancelled = true;
    };
  }, [sessionId, file?.path]);

  if (!file) {
    return (
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 shadow-sm min-h-[420px] flex flex-col items-center justify-center p-6 text-center">
        <FileCode2 className="w-10 h-10 text-zinc-400 dark:text-zinc-500 mb-3" />
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Selecione um arquivo à esquerda
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          O código completo com destaque de sintaxe será exibido aqui.
        </p>
      </div>
    );
  }

  const prismLang = normalizePrismLanguage(file.language, file.path);
  const codeToRender = fullCode || file.preview || '';

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 shadow-sm flex flex-col overflow-hidden min-w-0">
      {/* Header do preview */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-700/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              className="lg:hidden inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-violet-500 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arquivos</span>
            </button>
          )}
          <span
            title={file.path}
            className="font-mono text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate"
          >
            {file.path}
          </span>
          <span className="text-xs text-zinc-400 dark:text-zinc-500 shrink-0 tabular-nums">
            · {formatSizeKb(file.size)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => downloadFile(sessionId, file.path)}
          disabled={isExpired404}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-700/60 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-medium px-3 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Baixar este arquivo</span>
        </button>
      </div>

      {/* Aviso amigável caso a sessão tenha expirado (HTTP 404) */}
      {loadError && (
        <div className="px-4 py-3 border-b border-red-500/30 bg-red-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{loadError}</span>
          </div>
          {isExpired404 && onNewExtraction && (
            <button
              type="button"
              onClick={onNewExtraction}
              className="text-xs font-medium text-white bg-violet-600 hover:bg-violet-500 rounded-md px-3 py-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              Nova extração
            </button>
          )}
        </div>
      )}

      {/* Área do código com syntax highlighting */}
      <div className="relative overflow-auto max-h-[560px] bg-[#1e1e1e]">
        {loadingCode && (
          <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-2 rounded-md bg-zinc-900/90 border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300">
            <Spinner size="sm" />
            <span>Carregando código...</span>
          </div>
        )}

        <SyntaxHighlighter
          language={prismLang}
          style={vscDarkPlus}
          showLineNumbers
          wrapLongLines={false}
          customStyle={{
            margin: 0,
            padding: '1rem',
            fontSize: '0.8125rem',
            lineHeight: '1.6',
            background: '#1e1e1e',
            minHeight: '380px',
          }}
          lineNumberStyle={{
            minWidth: '2.75em',
            paddingRight: '1em',
            color: '#6e7681',
            userSelect: 'none',
          }}
        >
          {codeToRender}
        </SyntaxHighlighter>
      </div>
    </div>
  );
}
