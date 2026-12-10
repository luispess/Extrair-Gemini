import { useState, useCallback } from 'react';
import { extractFromText, extractFromLinks } from '../api.js';

/**
 * Hook responsável por orquestrar chamadas de extração, estados de loading,
 * tratamento de erros e reset/restauração de sessões.
 */
export function useExtract() {
  const [sessionId, setSessionId] = useState(null);
  const [files, setFiles] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMode, setLoadingMode] = useState(null); // 'text' | 'link' | null
  const [error, setError] = useState(null);

  /**
   * Extrai arquivos a partir de texto colado.
   */
  const extractText = useCallback(async (text) => {
    setLoading(true);
    setLoadingMode('text');
    setError(null);

    const res = await extractFromText(text);

    setLoading(false);
    setLoadingMode(null);

    if (!res.ok) {
      setError(res.error);
      return { ok: false, error: res.error };
    }

    const nextSessionId = res.data?.sessionId || null;
    const nextFiles = res.data?.files || [];
    const nextWarnings = res.data?.warnings || [];

    setSessionId(nextSessionId);
    setFiles(nextFiles);
    setWarnings(nextWarnings);
    setErrors([]);

    return {
      ok: true,
      data: {
        sessionId: nextSessionId,
        files: nextFiles,
        warnings: nextWarnings,
        errors: [],
      },
    };
  }, []);

  /**
   * Extrai arquivos a partir de uma lista de links compartilhados.
   */
  const extractLinks = useCallback(async (links) => {
    setLoading(true);
    setLoadingMode('link');
    setError(null);

    const res = await extractFromLinks(links);

    setLoading(false);
    setLoadingMode(null);

    if (!res.ok) {
      setError(res.error);
      return { ok: false, error: res.error };
    }

    const nextSessionId = res.data?.sessionId || null;
    const nextFiles = res.data?.files || [];
    const nextWarnings = res.data?.warnings || [];
    const nextErrors = res.data?.errors || [];

    // Caso todos os links tenham falhado e nenhum arquivo tenha sido extraído
    if (nextFiles.length === 0 && nextErrors.length > 0) {
      const firstErrMsg = nextErrors[0]?.message || 'Nenhum arquivo extraído dos links informados.';
      setSessionId(nextSessionId);
      setFiles([]);
      setWarnings(nextWarnings);
      setErrors(nextErrors);
      setError(firstErrMsg);
      return {
        ok: false,
        error: firstErrMsg,
        data: {
          sessionId: nextSessionId,
          files: nextFiles,
          warnings: nextWarnings,
          errors: nextErrors,
        },
      };
    }

    setSessionId(nextSessionId);
    setFiles(nextFiles);
    setWarnings(nextWarnings);
    setErrors(nextErrors);

    return {
      ok: true,
      data: {
        sessionId: nextSessionId,
        files: nextFiles,
        warnings: nextWarnings,
        errors: nextErrors,
      },
    };
  }, []);

  /**
   * Restaura metadados de uma sessão salva no localStorage.
   */
  const restoreSession = useCallback((saved) => {
    if (!saved || !saved.sessionId || !Array.isArray(saved.files)) return;
    setSessionId(saved.sessionId);
    setFiles(saved.files);
    setWarnings(saved.warnings || []);
    setErrors(saved.errors || []);
    setError(null);
  }, []);

  /**
   * Limpa o estado atual da extração para iniciar uma nova.
   */
  const reset = useCallback(() => {
    setSessionId(null);
    setFiles([]);
    setWarnings([]);
    setErrors([]);
    setError(null);
    setLoading(false);
    setLoadingMode(null);
  }, []);

  return {
    files,
    warnings,
    errors,
    sessionId,
    loading,
    loadingMode,
    error,
    extractText,
    extractLinks,
    restoreSession,
    reset,
  };
}
