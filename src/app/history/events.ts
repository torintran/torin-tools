/** Opens the History & data drawer from anywhere (header, tool page), optionally filtered to one tool. */
const listeners = new Set<(toolId?: string) => void>();

export function openHistory(toolId?: string) {
  for (const listener of listeners) listener(toolId);
}

export function onOpenHistory(listener: (toolId?: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
