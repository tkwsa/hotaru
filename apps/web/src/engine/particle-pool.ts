/** 光の玉のように大量に生成・破棄されるオブジェクトを再利用するためのプール。 */
export class ParticlePool<T> {
  private readonly free: T[] = [];
  private readonly create: () => T;
  private readonly reset: (item: T) => void;

  constructor(create: () => T, reset: (item: T) => void) {
    this.create = create;
    this.reset = reset;
  }

  acquire(): T {
    return this.free.pop() ?? this.create();
  }

  release(item: T): void {
    this.reset(item);
    this.free.push(item);
  }

  get availableCount(): number {
    return this.free.length;
  }
}
