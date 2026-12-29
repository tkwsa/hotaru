/** 経路ごとに覚えておく、呼び出した側のホストの上限 */
const MAX_HOSTS = 1000;

/** 初めて見たホストを足す。変わらなければ同じ Set を返す */
export function addSourceHost(hosts: ReadonlySet<string>, host: string): ReadonlySet<string> {
  if (hosts.has(host)) {
    return hosts;
  }
  const next = new Set(hosts).add(host);
  if (next.size > MAX_HOSTS) {
    const [oldest = host] = next;
    next.delete(oldest);
  }
  return next;
}
