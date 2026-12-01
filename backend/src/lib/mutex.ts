/**
 * Serializes asynchronous mutations so overlapping HTTP requests cannot
 * overwrite each other's read-modify-write changes.
 */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();

  async runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release: () => void = () => undefined;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous.catch(() => undefined);
    try {
      return await operation();
    } finally {
      release();
    }
  }
}
