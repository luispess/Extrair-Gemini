import { Clipboard, Link2 } from 'lucide-react';
import { PasteTextTab } from './PasteTextTab.jsx';
import { LinkTab } from './LinkTab.jsx';

export function InputTabs({
  activeTab,
  onTabChange,
  onExtractText,
  onExtractLinks,
  loading,
  loadingMode,
}) {
  return (
    <section className="w-full max-w-4xl mx-auto">
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 shadow-sm overflow-hidden">
        {/* Abas de seleção de entrada */}
        <div
          role="tablist"
          aria-label="Método de extração"
          className="flex border-b border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-zinc-800/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'text'}
            onClick={() => onTabChange('text')}
            disabled={loading}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'text'
                ? 'border-violet-500 text-violet-600 dark:text-violet-400 bg-white dark:bg-zinc-800'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Clipboard className="w-4 h-4" />
            <span>Colar conversa</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'link'}
            onClick={() => onTabChange('link')}
            disabled={loading}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'link'
                ? 'border-violet-500 text-violet-600 dark:text-violet-400 bg-white dark:bg-zinc-800'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>Usar link</span>
          </button>
        </div>

        {/* Barra de progresso indeterminada durante requisições */}
        {loading && (
          <div className="border-b border-zinc-200 dark:border-zinc-700/80 bg-violet-500/5 px-6 py-3">
            <div className="flex items-center justify-between text-xs font-medium text-violet-700 dark:text-violet-300 mb-2">
              <span>
                {loadingMode === 'link'
                  ? 'Acessando e extraindo arquivos...'
                  : 'Processando conversa...'}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
              <div className="h-full w-1/2 rounded-full bg-violet-500 animate-indeterminate" />
            </div>
          </div>
        )}

        {/* Conteúdo da aba ativa */}
        <div className="p-6">
          {activeTab === 'text' ? (
            <PasteTextTab onExtract={onExtractText} loading={loading} />
          ) : (
            <LinkTab onExtract={onExtractLinks} loading={loading} />
          )}
        </div>
      </div>
    </section>
  );
}
