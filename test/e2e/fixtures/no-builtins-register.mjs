// Simulates a page that loads the published files directly: no Node built-in
// can be imported, and there is no process.getBuiltinModule to fall back on.
import { isBuiltin, registerHooks } from "node:module";

delete process.getBuiltinModule;

registerHooks({
  resolve(specifier, context, next) {
    if (isBuiltin(specifier)) {
      throw new Error(`Failed to resolve module specifier "${specifier}"`);
    }
    return next(specifier, context);
  },
});
