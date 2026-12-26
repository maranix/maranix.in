import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig, transformWithEsbuild, type Plugin } from "vite-plus";
import { injectPrerenderedHtml } from "./prerender.ts";

const CRITICAL_LINK_RE =
  /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']\.\/src\/styles\/critical\.css["'][^>]*\/?>\s*/i;
const STYLESHEET_LINK_RE = /<link\s+rel=["']stylesheet["'][^>]*href=["']([^"']+\.css)["'][^>]*>/g;

function resolveCssImports(filePath: string, seen = new Set<string>()): string {
  const abs = path.resolve(filePath);
  if (seen.has(abs)) return "";
  seen.add(abs);
  const requireFromFile = createRequire(abs);
  const css = fs.readFileSync(abs, "utf8");
  return css.replace(/@import\s+["']([^"']+)["']\s*;/g, (match, specifier: string) => {
    if (/^(?:https?:|data:)/.test(specifier)) return match;
    const resolved = specifier.startsWith(".")
      ? path.resolve(path.dirname(abs), specifier)
      : requireFromFile.resolve(specifier);
    return resolveCssImports(resolved, seen);
  });
}

function criticalCssPlugins(): Plugin[] {
  let rootDir = process.cwd();
  let criticalCss = "";

  const stripCriticalPre: Plugin = {
    name: "strip-critical-css-link",
    apply: "build",
    configResolved(config) {
      rootDir = config.root;
    },
    async buildStart() {
      const entry = path.resolve(rootDir, "src/styles/critical.css");
      const raw = resolveCssImports(entry);
      const result = await transformWithEsbuild(raw, "critical.css", {
        loader: "css",
        minify: true,
      });
      criticalCss = result.code.trim();
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace(CRITICAL_LINK_RE, "");
      },
    },
  };

  const inlineAndDeferPost: Plugin = {
    name: "inline-critical-and-defer-css",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        let matched = false;
        const deferred = html.replace(STYLESHEET_LINK_RE, (_match, href: string) => {
          const styleBlock = !matched && criticalCss ? `<style>${criticalCss}</style>\n    ` : "";
          matched = true;
          return (
            `${styleBlock}<link rel="stylesheet" href="${href}" media="print" onload="this.onload=null;this.media='all'" />\n` +
            `    <noscript><link rel="stylesheet" href="${href}" /></noscript>`
          );
        });
        if (!matched && criticalCss) {
          return deferred.replace("</head>", `    <style>${criticalCss}</style>\n  </head>`);
        }
        return deferred;
      },
    },
  };

  return [stripCriticalPre, inlineAndDeferPost];
}

function prerenderPlugin(): Plugin {
  let rootDir = process.cwd();
  return {
    name: "prerender-static-html",
    configResolved(config) {
      rootDir = config.root;
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return injectPrerenderedHtml(html, rootDir);
      },
    },
  };
}

export default defineConfig({
  plugins: [prerenderPlugin(), ...criticalCssPlugins()],
});
