import { useState } from 'react';
import { AlertTriangle, Plus, Trash2, Link2, Sparkles } from 'lucide-react';
import { Spinner } from './Spinner.jsx';

const EXAMPLE_LINK = 'https://share.gemini.google/GWfZ3aiB0olB';

export function LinkTab({ onExtract, loading }) {
  const [inputUrl, setInputUrl] = useState('');
  const [links, setLinks] = useState([]);
  const [localError, setLocalError] = useState('');

  const addLink = (rawUrl) => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return;

    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setLocalError('Informe uma URL válida começando com http:// ou https://');
        return;
      }
    } catch {
      setLocalError('Formato de URL inválido. Verifique o link informado.');
      return;
    }

    if (links.includes(trimmed)) {
      setLocalError('Este link já foi adicionado à lista.');
      return;
    }

    setLocalError('');
    setLinks((prev) => [...prev, trimmed]);
    setInputUrl('');
  };

  const handleAddClick = () => {
    addLink(inputUrl);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addLink(inputUrl);
    }
  };

  const handleRemoveLink = (targetUrl) => {
    setLinks((prev) => prev.filter((item) => item !== targetUrl));
  };

  const handleAddExample = () => {
    setLocalError('');
    if (!links.includes(EXAMPLE_LINK)) {
      setLinks((prev) => [...prev, EXAMPLE_LINK]);
    }
    setInputUrl(EXAMPLE_LINK);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loading) return;

    // Se houver URL digitada no campo que ainda não foi adicionada, tenta incluir automaticamente
    let finalLinks = [...links];
    if (inputUrl.trim()) {
      try {
        const parsed = new URL(inputUrl.trim());
        if (['http:', 'https:'].includes(parsed.protocol) && !finalLinks.includes(inputUrl.trim())) {
          finalLinks.push(inputUrl.trim());
          setLinks(finalLinks);
          setInputUrl('');
          setLocalError('');
        }
      } catch {
        if (finalLinks.length === 0) {
          setLocalError('Formato de URL inválido. Verifique o link informado.');
          return;
        }
      }
    }

    if (finalLinks.length === 0) return;
    onExtract(finalLinks);
  };

  const canSubmit = (links.length > 0 || inputUrl.trim().length > 0) && !loading;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
        <AlertTriangle className="w-5 h-5 shrink-0 text-amber-500 mt-0.5" />
        <p>
          Este método depende da estrutura da página do Google e pode falhar. Se falhar, use &apos;Colar conversa&apos;.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="gemini-link-input"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Links compartilhados do Gemini
        </label>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="gemini-link-input"
              type="url"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                if (localError) setLocalError('');
              }}
              onKeyDown={handleKeyDown}
              disabled={loading}
              placeholder="https://share.gemini.google/..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500 transition-colors disabled:opacity-60"
            />
          </div>
          <button
            type="button"
            onClick={handleAddClick}
            disabled={!inputUrl.trim() || loading}
            aria-label="Adicionar link"
            title="Adicionar link à lista"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-700/60 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 p-2.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {localError && (
          <p className="text-xs text-red-500 dark:text-red-400">{localError}</p>
        )}
      </div>

      {links.length > 0 && (
        <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {links.map((url) => (
            <li
              key={url}
              className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-zinc-900/70 px-3.5 py-2.5 text-sm"
            >
              <span className="font-mono text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 truncate">
                {url}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveLink(url)}
                disabled={loading}
                aria-label={`Remover ${url}`}
                className="text-zinc-400 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1 rounded shrink-0 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-600/40 disabled:cursor-not-allowed text-white font-medium rounded-lg px-6 py-3 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? (
            <>
              <Spinner size="sm" />
              <span>Extraindo...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Tentar extrair</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleAddExample}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-700/50 text-zinc-700 dark:text-zinc-300 font-medium px-5 py-3 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar exemplo</span>
        </button>
      </div>
    </form>
  );
}
