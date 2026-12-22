/** Files of dropped folders, with the same `webkitRelativePath` a folder picker gives. Undefined when no folder was dropped. */
export function droppedFolder(items: DataTransferItemList): Promise<File[]> | undefined {
  // Entries are only readable during the drop event, so they are taken before the first wait.
  const entries = Array.from(items, (item) => item.webkitGetAsEntry()).filter((entry) => entry !== null);
  return entries.some(({ isDirectory }) => isDirectory) ? filesOf(entries) : undefined;
}

async function filesOf(entries: readonly FileSystemEntry[]): Promise<File[]> {
  const files: File[] = [];
  for (const waiting = [...entries]; waiting.length;) {
    const entry = waiting.pop()!;
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      // Browsers hand out a folder in pieces of about 100, then an empty list.
      for (;;) {
        const some = await new Promise<FileSystemEntry[]>((resolve) => reader.readEntries(resolve, () => resolve([])));
        if (!some.length) break;
        waiting.push(...some);
      }
    } else {
      const file = await new Promise<File | undefined>((resolve) => (entry as FileSystemFileEntry).file(resolve, () => resolve(undefined)));
      if (file) { Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.slice(1) }); files.push(file); }
    }
  }
  return files;
}
