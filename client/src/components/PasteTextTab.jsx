import { useState } from 'react';
import { Sparkles, Eraser } from 'lucide-react';
import { Spinner } from './Spinner.jsx';

export function PasteTextTab({ onExtract, loading }) {
  const [text, setText] = useState('');

  const isDisabled = !text.trim() || loading;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isDisabled) return;
    onExtract(text);
  };

  const handleClear = () => {
    setText('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        Abra o chat do Gemini, selecione toda a conversa (Ctrl+A) e cole aqui.
      </p>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={loading}
        placeholder="Cole aqui o conteúdo completo da conversa com blocos de código Markdown (```...```) ou HTML..."
        className="w-full min-h-[300px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-4 font-mono text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500 transition-colors resize-y disabled:opacity-60"
      />

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={isDisabled}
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
              <span>Extrair arquivos</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleClear}
          disabled={!text || loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-700/50 text-zinc-700 dark:text-zinc-300 font-medium px-5 py-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Eraser className="w-4 h-4" />
          <span>Limpar</span>
        </button>
      </div>
    </form>
  );
}
