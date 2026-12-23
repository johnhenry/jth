// Simulates a browser/Worker bundle: AsyncLocalStorage is replaced by a shim
// that only keeps the store for the synchronous part of run().
const real = process.getBuiltinModule.bind(process);

class AsyncLocalStorage {
  #store;
  run(store, fn, ...args) {
    const prev = this.#store;
    this.#store = store;
    try { return fn(...args); } finally { this.#store = undefined; }
  }
  getStore() { return this.#store; }
}

process.getBuiltinModule = (id) =>
  id === "node:async_hooks" || id === "async_hooks" ? { AsyncLocalStorage } : real(id);
