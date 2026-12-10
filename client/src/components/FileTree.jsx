import { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  FileText,
  FileType2,
  File,
} from 'lucide-react';

/**
 * buildTree(files)
 * Converte uma lista plana de arquivos [{ path, language, size, preview }] em uma
 * estrutura de árvore hierárquica com pastas e arquivos ordenada.
 *
 * Estrutura de cada nó:
 * - Pasta: { name: string, path: string, type: 'folder', children: Node[], fileCount: number }
 * - Arquivo: { name: string, type: 'file', path: string, size: number, language: string, preview?: string }
 */
export function buildTree(files) {
  // Raiz temporária indexada por objeto de mapa para montagem rápida O(n * profundidade)
  const rootMap = new Map();

  for (const file of files) {
    // Normaliza separadores e remove barras extras no início/fim
    const cleanPath = (file.path || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (!cleanPath) continue;

    const parts = cleanPath.split('/');
    let currentMap = rootMap;
    let accumulatedPath = '';

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${part}` : part;
      const isFile = i === parts.length - 1;

      if (isFile) {
        // Nó folha (arquivo) - preserva metadados originais retornados pelo backend
        currentMap.set(`file:${part}`, {
          name: part,
          type: 'file',
          path: file.path,
          size: file.size || 0,
          language: file.language || 'text',
          preview: file.preview || '',
        });
      } else {
        // Nó intermediário (pasta) - cria apenas se ainda não existir nesse nível
        const folderKey = `folder:${part}`;
        if (!currentMap.has(folderKey)) {
          currentMap.set(folderKey, {
            name: part,
            path: accumulatedPath,
            type: 'folder',
            childrenMap: new Map(),
          });
        }
        currentMap = currentMap.get(folderKey).childrenMap;
      }
    }
  }

  /**
   * Converte recursivamente os Maps internos em arrays ordenados:
   * 1. Pastas sempre vêm antes de arquivos
   * 2. Dentro de cada grupo, ordena alfabeticamente (case-insensitive)
   * 3. Calcula o total recursivo de arquivos (fileCount) de cada pasta
   */
  function finalizeNodes(nodeMap) {
    const folders = [];
    const fileNodes = [];

    for (const node of nodeMap.values()) {
      if (node.type === 'folder') {
        const children = finalizeNodes(node.childrenMap);
        const fileCount = children.reduce(
          (acc, child) => acc + (child.type === 'folder' ? child.fileCount : 1),
          0
        );
        folders.push({
          name: node.name,
          path: node.path,
          type: 'folder',
          children,
          fileCount,
        });
      } else {
        fileNodes.push(node);
      }
    }

    folders.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    fileNodes.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

    return [...folders, ...fileNodes];
  }

  return finalizeNodes(rootMap);
}

/**
 * Seleciona um ícone e cor sutil de acordo com a extensão do arquivo.
 */
function getFileIcon(filename) {
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  switch (ext) {
    case 'js':
    case 'jsx':
      return <FileCode2 className="w-4 h-4 shrink-0 text-amber-400" />;
    case 'ts':
    case 'tsx':
      return <FileCode2 className="w-4 h-4 shrink-0 text-sky-400" />;
    case 'py':
      return <FileCode2 className="w-4 h-4 shrink-0 text-emerald-400" />;
    case 'html':
    case 'htm':
      return <FileCode2 className="w-4 h-4 shrink-0 text-orange-400" />;
    case 'css':
    case 'scss':
    case 'sass':
      return <FileType2 className="w-4 h-4 shrink-0 text-violet-400" />;
    case 'json':
      return <FileJson className="w-4 h-4 shrink-0 text-yellow-400" />;
    case 'md':
    case 'txt':
      return <FileText className="w-4 h-4 shrink-0 text-zinc-400" />;
    default:
      return <File className="w-4 h-4 shrink-0 text-zinc-400" />;
  }
}

function TreeNode({ node, depth, collapsed, onToggleFolder, selectedPath, onSelect }) {
  if (node.type === 'folder') {
    const isCollapsed = collapsed.has(node.path);

    return (
      <div>
        <button
          type="button"
          onClick={() => onToggleFolder(node.path)}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className="w-full flex items-center gap-1.5 pr-3 py-1.5 text-left text-sm rounded-md text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700/50 transition-colors"
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0 text-zinc-400" />
          )}
          {isCollapsed ? (
            <Folder className="w-4 h-4 shrink-0 text-violet-500 dark:text-violet-400" />
          ) : (
            <FolderOpen className="w-4 h-4 shrink-0 text-violet-500 dark:text-violet-400" />
          )}
          <span className="truncate font-medium flex-1">{node.name}</span>
          <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
            {node.fileCount}
          </span>
        </button>

        {!isCollapsed && (
          <div className="mt-0.5 space-y-0.5">
            {node.children.map((child) => (
              <TreeNode
                key={child.type === 'folder' ? `d:${child.path}` : `f:${child.path}`}
                node={child}
                depth={depth + 1}
                collapsed={collapsed}
                onToggleFolder={onToggleFolder}
                selectedPath={selectedPath}
                onSelect={onSelect}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isSelected = selectedPath === node.path;

  return (
    <button
      type="button"
      onClick={() => onSelect(node)}
      style={{ paddingLeft: `${depth * 14 + 26}px` }}
      title={node.path}
      className={`w-full flex items-center gap-2 pr-3 py-1.5 text-left text-sm rounded-md transition-colors ${
        isSelected
          ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 font-medium'
          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700/40'
      }`}
    >
      {getFileIcon(node.name)}
      <span className="truncate flex-1">{node.name}</span>
    </button>
  );
}

export function FileTree({ files, selectedFile, onSelect }) {
  // Conjunto de paths de pastas colapsadas (inicia vazio = todas expandidas)
  const [collapsed, setCollapsed] = useState(() => new Set());

  const tree = useMemo(() => buildTree(files || []), [files]);

  const handleToggleFolder = (folderPath) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
  };

  return (
    <aside className="rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800 shadow-sm flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-700/80 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Estrutura de arquivos
        </h2>
        <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
          {files.length}
        </span>
      </div>

      <div className="p-2 overflow-y-auto max-h-[560px] space-y-0.5">
        {tree.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 px-3 py-4 text-center">
            Nenhum arquivo para exibir.
          </p>
        ) : (
          tree.map((node) => (
            <TreeNode
              key={node.type === 'folder' ? `d:${node.path}` : `f:${node.path}`}
              node={node}
              depth={0}
              collapsed={collapsed}
              onToggleFolder={handleToggleFolder}
              selectedPath={selectedFile?.path}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </aside>
  );
}
