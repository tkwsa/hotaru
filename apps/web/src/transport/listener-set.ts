/** 購読者の集まり。購読を解除する関数を返し、全員がいなくなったら onEmpty を呼ぶ */
export class ListenerSet<T> {
  private readonly listeners = new Set<(value: T) => void>();

  get size(): number {
    return this.listeners.size;
  }

  add(listener: (value: T) => void, onRemoved: () => void): () => void {
    const listeners = this.listeners;
    listeners.add(listener);
    return function unsubscribe(): void {
      listeners.delete(listener);
      onRemoved();
    };
  }

  emit(value: T): void {
    for (const listener of this.listeners) {
      listener(value);
    }
  }
}
