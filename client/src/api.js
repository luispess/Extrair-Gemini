/**
 * api.js
 * Camada de comunicação HTTP com o backend usando fetch nativo.
 * Todas as requisições retornam um objeto padronizado: { ok, data, error, status }.
 */

/**
 * Normaliza cada segmento de um caminho relativo para uso seguro em URLs.
 * Evita que caracteres especiais quebrem a rota mantendo as barras de diretório.
 */
function encodeFilePath(filePath) {
  return filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

/**
 * Helper genérico para parsear respostas JSON e tratar erros HTTP ou de rede.
 */
async function requestJson(url, options) {
  try {
    const response = await fetch(url, options);
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : null;

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
        error:
          (payload && (payload.error || payload.message)) ||
          `Erro HTTP ${response.status} ao comunicar com o servidor.`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: payload,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error:
        err?.message === 'Failed to fetch'
          ? 'Não foi possível conectar ao servidor backend (verifique se está rodando na porta 3001).'
          : err?.message || 'Erro de rede inesperado.',
    };
  }
}

/**
 * Envia o texto completo de uma conversa colada do Gemini para extração.
 * @param {string} text
 * @returns {Promise<{ ok: boolean, data: { sessionId: string, files: Array, warnings: string[] } | null, error: string | null, status: number }>}
 */
export async function extractFromText(text) {
  return requestJson('/api/extract/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

/**
 * Envia uma lista de URLs share.gemini.google para extração via scraping no backend.
 * @param {string[]} links
 * @returns {Promise<{ ok: boolean, data: { sessionId: string, files: Array, warnings: string[], errors: Array } | null, error: string | null, status: number }>}
 */
export async function extractFromLinks(links) {
  return requestJson('/api/extract/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ links }),
  });
}

/**
 * Busca o conteúdo completo de um arquivo da sessão no backend para exibição no CodePreview.
 * Trata 404 explicitamente para detectar sessões expiradas (restauradas do localStorage).
 * @param {string} sessionId
 * @param {string} filePath
 */
export async function fetchFileContent(sessionId, filePath) {
  try {
    const url = `/api/download/${encodeURIComponent(sessionId)}/${encodeFilePath(filePath)}`;
    const response = await fetch(url);

    if (response.status === 404) {
      return {
        ok: false,
        status: 404,
        data: null,
        error: 'Sessão expirada ou arquivo não encontrado no servidor.',
      };
    }

    if (!response.ok) {
      let msg = `Erro HTTP ${response.status} ao carregar arquivo.`;
      try {
        const errJson = await response.json();
        if (errJson?.error) msg = errJson.error;
      } catch {
        // Ignora falha ao ler corpo de erro não-JSON
      }
      return {
        ok: false,
        status: response.status,
        data: null,
        error: msg,
      };
    }

    const content = await response.text();
    return {
      ok: true,
      status: response.status,
      data: content,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err?.message || 'Erro de rede ao carregar conteúdo do arquivo.',
    };
  }
}

/**
 * Abre o download individual de um arquivo em uma nova aba.
 * @param {string} sessionId
 * @param {string} filePath
 */
export function downloadFile(sessionId, filePath) {
  const url = `/api/download/${encodeURIComponent(sessionId)}/${encodeFilePath(filePath)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Dispara o download do arquivo ZIP completo da sessão.
 * @param {string} sessionId
 */
export function downloadZip(sessionId) {
  const url = `/api/zip/${encodeURIComponent(sessionId)}`;
  window.location.href = url;
}
