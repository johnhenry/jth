// Simulates a bare browser: `async_hooks` cannot be resolved at all.
import { registerHooks } from "node:module";

delete process.getBuiltinModule;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "node:async_hooks" || specifier === "async_hooks") {
      throw new Error(`Failed to resolve module specifier "${specifier}"`);
    }
    return next(specifier, context);
  },
});
