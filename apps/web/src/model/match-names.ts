/** 一度に出す候補の数 */
const MAX_MATCHES = 8;

/** query を含む名前。先頭が合うものを先に、あとは名前の順に並べる */
export function matchNames(names: Iterable<string>, query: string): string[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") {
    return [];
  }
  const starting: string[] = [];
  const containing: string[] = [];
  for (const name of names) {
    const at = name.toLowerCase().indexOf(wanted);
    if (at >= 0) {
      (at === 0 ? starting : containing).push(name);
    }
  }
  return [...starting.sort(), ...containing.sort()].slice(0, MAX_MATCHES);
}
