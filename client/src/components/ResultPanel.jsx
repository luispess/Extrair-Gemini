import { useState } from 'react';
import {
  Download,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { FileTree } from './FileTree.jsx';
import { CodePreview } from './CodePreview.jsx';
import { downloadZip } from '../api.js';

export function ResultPanel({
  sessionId,
  files,
  warnings = [],
  errors = [],
  selectedFile,
  onSelectFile,
  onReset,
  onZipDownloaded,
  onSessionExpired,
}) {
  const [alertsOpen, setAlertsOpen] = useState(errors.length > 0);
  const hasNotices = warnings.length > 0 || errors.length > 0;

  const handleDownloadZip = () => {
    if (!sessionId) return;
    downloadZip(sessionId);
    if (onZipDownloaded) {
      onZipDownloaded();
    }
  };

  const countLabel =
    files.length === 1
      ? '1 arquivo extraído'
      : `${files.length} arquivos extraídos`;

  return (
    <section className="w-full max-w-6xl mx-auto space-y-4">
      {/* Barra superior com contagem e ações principais */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
            {countLabel}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
            Sessão {sessionId?.slice(0, 8)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-700/50 text-zinc-700 dark:text-zinc-200 text-sm font-medium px-4 py-2.5 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Nova extração</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={files.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/40 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2.5 shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Baixar tudo (.zip)</span>
          </button>
        </div>
      </div>

      {/* Layout principal 2 colunas: árvore à esquerda + preview à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 items-start">
        <FileTree
          files={files}
          selectedFile={selectedFile}
          onSelect={onSelectFile}
        />

        {/* Em mobile, esconde a coluna de preview até o usuário selecionar um arquivo */}
        <div className={`${selectedFile ? 'block' : 'hidden lg:block'} min-w-0`}>
          <CodePreview
            sessionId={sessionId}
            file={selectedFile}
            onBackMobile={() => onSelectFile(null)}
            onSessionExpired={onSessionExpired}
            onNewExtraction={onReset}
          />
        </div>
      </div>

      {/* Seção colapsável de avisos e erros */}
      {hasNotices && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setAlertsOpen((prev) => !prev)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-700/30 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              {alertsOpen ? (
                <ChevronDown className="w-4 h-4 text-zinc-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              )}
              <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                Avisos e ocorrências da extração
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                ({warnings.length + errors.length})
              </span>
            </div>
          </button>

          {alertsOpen && (
            <div className="px-5 pb-5 pt-2 space-y-3 border-t border-zinc-200 dark:border-zinc-700/80">
              {warnings.map((warning, idx) => (
                <div
                  key={`warn-${idx}`}
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-200"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                  <span>{warning}</span>
                </div>
              ))}

              {errors.map((errItem, idx) => (
                <div
                  key={`err-${idx}`}
                  className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-800 dark:text-red-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                  <div className="min-w-0">
                    {errItem.link && errItem.link !== 'unknown' && (
                      <p className="font-mono text-xs text-red-600 dark:text-red-300 truncate mb-0.5">
                        {errItem.link}
                      </p>
                    )}
                    <p>{errItem.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
