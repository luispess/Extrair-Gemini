import { useState, useEffect, useCallback } from 'react';
import { Code2, Sun, Moon, Trash2 } from 'lucide-react';
import { InputTabs } from './components/InputTabs.jsx';
import { ResultPanel } from './components/ResultPanel.jsx';
import { Toasts } from './components/Toasts.jsx';
import { useExtract } from './hooks/useExtract.js';

const THEME_STORAGE_KEY = 'gemini-extractor-theme';
const LAST_RESULT_STORAGE_KEY = 'gemini-extractor-last';

export default function App() {
  // Tema inicial: lê localStorage ou assume 'dark' como padrão
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Estado global de navegação da UI: 'input' (entrada) ou 'result' (árvore + preview)
  const [mode, setMode] = useState('input');
  const [activeTab, setActiveTab] = useState('text');
  const [selectedFile, setSelectedFile] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [hasSavedHistory, setHasSavedHistory] = useState(false);

  const {
    files,
    warnings,
    errors,
    sessionId,
    loading,
    loadingMode,
    extractText,
    extractLinks,
    restoreSession,
    reset,
  } = useExtract();

  // Sincroniza a classe .dark no elemento <html> e persiste preferência
  useEffect(() => {
    const rootEl = document.documentElement;
    if (theme === 'dark') {
      rootEl.classList.add('dark');
    } else {
      rootEl.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignora indisponibilidade de storage
    }
  }, [theme]);

  // Adiciona toast com auto-dismiss após 4 segundos
  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hidrata metadados da última extração salvos em localStorage ao iniciar o app
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LAST_RESULT_STORAGE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      if (parsed && parsed.sessionId && Array.isArray(parsed.files) && parsed.files.length > 0) {
        restoreSession(parsed);
        setMode('result');
        setHasSavedHistory(true);
        // Em desktop seleciona primeiro arquivo; em mobile mantém null para respeitar UX
        if (window.innerWidth >= 1024) {
          setSelectedFile(parsed.files[0]);
        }
      }
    } catch {
      localStorage.removeItem(LAST_RESULT_STORAGE_KEY);
    }
  }, [restoreSession]);

  /**
   * Persiste apenas metadados (sessionId + paths/sizes/languages) no localStorage,
   * nunca o conteúdo completo do código.
   */
  const persistMetadata = useCallback((data) => {
    try {
      const metadataOnly = {
        sessionId: data.sessionId,
        files: (data.files || []).map((f) => ({
          path: f.path,
          language: f.language,
          size: f.size,
        })),
        warnings: data.warnings || [],
        errors: data.errors || [],
        savedAt: Date.now(),
      };
      localStorage.setItem(LAST_RESULT_STORAGE_KEY, JSON.stringify(metadataOnly));
      setHasSavedHistory(true);
    } catch {
      // Ignora limite de quota do localStorage
    }
  }, []);

  // Troca de estado: Entrada -> Resultado após extração por texto
  const handleExtractText = async (text) => {
    const res = await extractText(text);
    if (!res.ok) {
      addToast(res.error || 'Erro ao extrair arquivos do texto.', 'error');
      return;
    }

    const extractedFiles = res.data.files || [];
    persistMetadata(res.data);
    setMode('result');
    setSelectedFile(window.innerWidth >= 1024 && extractedFiles.length > 0 ? extractedFiles[0] : null);

    const msg =
      extractedFiles.length === 1
        ? '1 arquivo extraído'
        : `${extractedFiles.length} arquivos extraídos`;
    addToast(msg, 'success');
  };

  // Troca de estado: Entrada -> Resultado após extração por links
  const handleExtractLinks = async (links) => {
    const res = await extractLinks(links);
    if (!res.ok) {
      addToast(res.error || 'Erro ao extrair arquivos dos links.', 'error');
      return;
    }

    const extractedFiles = res.data.files || [];
    persistMetadata(res.data);
    setMode('result');
    setSelectedFile(window.innerWidth >= 1024 && extractedFiles.length > 0 ? extractedFiles[0] : null);

    const msg =
      extractedFiles.length === 1
        ? '1 arquivo extraído'
        : `${extractedFiles.length} arquivos extraídos`;
    addToast(msg, 'success');
  };

  // Limpa sessão atual e histórico persistido, retornando à tela de entrada
  const handleReset = useCallback(() => {
    reset();
    setSelectedFile(null);
    setMode('input');
    setHasSavedHistory(false);
    try {
      localStorage.removeItem(LAST_RESULT_STORAGE_KEY);
    } catch {
      // Ignora erro de storage
    }
  }, [reset]);

  const handleSessionExpired = useCallback(() => {
    addToast('Sessão expirada no servidor. Inicie uma nova extração.', 'warning');
  }, [addToast]);

  const handleZipDownloaded = useCallback(() => {
    addToast('ZIP baixado', 'success');
  }, [addToast]);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-violet-600/15 border border-violet-500/30 flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                Gemini Code Extractor
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 truncate">
                Extraia todos os arquivos de código dos seus chats Gemini
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasSavedHistory && mode === 'result' && (
              <button
                type="button"
                onClick={handleReset}
                title="Limpar último resultado salvo"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar salvo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-violet-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 px-4 sm:px-6 py-8">
        {mode === 'input' ? (
          <InputTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onExtractText={handleExtractText}
            onExtractLinks={handleExtractLinks}
            loading={loading}
            loadingMode={loadingMode}
          />
        ) : (
          <ResultPanel
            sessionId={sessionId}
            files={files}
            warnings={warnings}
            errors={errors}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
            onReset={handleReset}
            onZipDownloaded={handleZipDownloaded}
            onSessionExpired={handleSessionExpired}
          />
        )}
      </main>

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
