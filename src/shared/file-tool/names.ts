/** Names stay unique inside a ZIP: `photo.jpg`, `photo-2.jpg`. */
export function uniqueNames(names: readonly string[]) {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf('.'), [stem, end] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
    let free = name;
    for (let copy = 2; used.has(free.toLowerCase()); copy++) free = `${stem}-${copy}${end}`;
    used.add(free.toLowerCase());
    return free;
  });
}
