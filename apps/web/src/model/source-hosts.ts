/** 経路ごとに覚えておく、呼び出した側のホストの上限 */
const MAX_HOSTS = 1000;

export function addSourceHost(hosts: Set<string>, host: string): void {
  hosts.add(host);
  if (hosts.size > MAX_HOSTS) {
    const [oldest = host] = hosts;
    hosts.delete(oldest);
  }
}
