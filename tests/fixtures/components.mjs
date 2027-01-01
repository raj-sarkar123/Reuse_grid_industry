import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import ts from "typescript";
import postcss from "postcss";
import tailwind from "tailwindcss";
const req = createRequire(import.meta.url);
export const bundle = new Map();
// Bundle the existing client components for an isolated browser page without creating a test route.
export function add(file) {
  if (bundle.has(file)) return;
  bundle.set(file, "");
  let source = readFileSync(file, "utf8");
  if (/\.tsx?$/.test(file))
    source = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText;
  source = source
    .replaceAll("process.env.NODE_ENV", '"production"')
    .replace(/require\(["']([^"']+)["']\)/g, (match, key) => {
      if (key === "./MapCanvas" || key.startsWith("next/")) return match;
      const local = key.startsWith("@/")
        ? resolve(key.slice(2))
        : key.startsWith(".")
          ? resolve(dirname(file), key)
          : key;
      let path;
      try {
        path = req.resolve(local, { paths: [dirname(file)] });
      } catch {
        try {
          path = req.resolve(local + ".tsx");
        } catch {
          path = req.resolve(local + ".ts");
        }
      }
      add(path);
      return "require(" + JSON.stringify(path) + ")";
    });
  bundle.set(file, source);
}
