export type Entry = { path: string; size: number };
export type Folder = { name: string; size: number; files: number; folders: Map<string, Folder>; items: Entry[] };
const empty = (name: string): Folder => ({ name, size: 0, files: 0, folders: new Map(), items: [] });

/** Builds the folder tree from file paths, adding every file to all folders above it. */
export function buildTree(entries: readonly Entry[]): Folder {
  const root = empty('');
  for (const { path, size } of entries) {
    const steps = path.split('/'), name = steps.pop()!;
    let folder = root;
    folder.size += size; folder.files++;
    for (const step of steps) {
      let next = folder.folders.get(step);
      if (!next) folder.folders.set(step, next = empty(step));
      folder = next; folder.size += size; folder.files++;
    }
    folder.items.push({ path: name, size });
  }
  return root;
}

/** Every folder with its full path and depth. */
export function allFolders(folder: Folder, path = '', depth = 0): { path: string; depth: number; folder: Folder }[] {
  return [...folder.folders.values()].flatMap((each) => { const full = path + each.name; return [{ path: full, depth: depth + 1, folder: each }, ...allFolders(each, full + '/', depth + 1)]; });
}

/** Draws the tree as text, folders first, down to `depth` levels. */
export function drawTree(folder: Folder, depth: number, size?: (bytes: number) => string, lead = ''): string[] {
  const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
  const rows = [...[...folder.folders.values()].sort((a, b) => byName(a.name, b.name)), ...[...folder.items].sort((a, b) => byName(a.path, b.path))];
  return rows.flatMap((row, index) => {
    const last = index === rows.length - 1, inside = 'folders' in row, note = size ? `  (${size(row.size)})` : '';
    return [lead + (last ? '└── ' : '├── ') + (inside ? row.name + '/' : row.path) + note, ...(inside && depth > 1 ? drawTree(row, depth - 1, size, lead + (last ? '    ' : '│   ')) : [])];
  });
}
