import { fileURLToPath } from "node:url";

import stylexRs from "@stylexswc/unplugin/vite";
import { build, type Plugin, type Rollup } from "vite";

const ENTRY_PLACEHOLDER = "__OOS1_PREACT_ENTRY__";

type StylexOptions = Parameters<typeof stylexRs>[0];

export function oos1PreactPlugin(
  stylexOptions: StylexOptions,
  clientPlaceholders: () => ReadonlyMap<string, string>,
): Plugin {
  const appRoot = fileURLToPath(new URL(".", import.meta.url));
  const lucideIconShim = fileURLToPath(new URL("./src/lib/preact-lucide-icon.ts", import.meta.url));
  const reactShim = fileURLToPath(new URL("./src/lib/preact-react.ts", import.meta.url));
  const reactDomShim = fileURLToPath(new URL("./src/lib/preact-dom.ts", import.meta.url));
  const reactDomClientShim = fileURLToPath(
    new URL("./src/lib/preact-dom-client.ts", import.meta.url),
  );
  let entryHref = "";

  return {
    name: "fenchem-oos1-preact",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      async handler(_options, bundle) {
        if (this.environment.name === "ssr") {
          if (!entryHref) this.error("the oos1 Preact entry must be built before the SSR bundle");
          for (const output of Object.values(bundle)) {
            if (output.type === "chunk" && output.code.includes(ENTRY_PLACEHOLDER)) {
              output.code = output.code.split(ENTRY_PLACEHOLDER).join(entryHref);
            }
          }
          return;
        }
        if (this.environment.name !== "client") return;

        const result = (await build({
          configFile: false,
          root: appRoot,
          mode: "production",
          logLevel: "warn",
          resolve: {
            tsconfigPaths: true,
            alias: [
              { find: /^react-dom\/client$/, replacement: reactDomClientShim },
              { find: /^react-dom$/, replacement: reactDomShim },
              { find: /^react\/jsx-runtime$/, replacement: "preact/jsx-runtime" },
              { find: /^react\/jsx-dev-runtime$/, replacement: "preact/jsx-dev-runtime" },
              { find: /^react$/, replacement: reactShim },
              { find: /^\.\.\/createLucideIcon\.mjs$/, replacement: lucideIconShim },
            ],
          },
          plugins: [
            stylexRs(stylexOptions),
            {
              name: "fenchem-oos1-preact-no-preload-helper",
              enforce: "pre",
              load(id) {
                if (id === "\0vite/preload-helper.js") {
                  return "export const __vitePreload = (load) => load();";
                }
              },
            },
          ],
          build: {
            write: false,
            emptyOutDir: false,
            modulePreload: false,
            rolldownOptions: {
              input: {
                "oos1-preact": fileURLToPath(new URL("./src/oos1-client.tsx", import.meta.url)),
              },
              output: {
                entryFileNames: "assets/[name]-[hash].js",
                chunkFileNames: "assets/p-[name]-[hash].js",
                codeSplitting: {
                  includeDependenciesRecursively: false,
                  groups: [
                    {
                      name: "oos1-common",
                      test: /variant-oos1[\\/](subpage-kit|contact-cta|balanced-columns|rise-reveal)\.tsx?$|prototype[\\/](shared[\\/](collapse|use-in-view)\.tsx?|motion-constants\.ts)$|lib[\\/]preact-dom\.ts$|lucide-react[\\/]dist[\\/]esm[\\/]icons[\\/](plus|chevron-down|chevron-right)\.mjs$/,
                    },
                  ],
                },
              },
            },
          },
        })) as Rollup.RollupOutput | Rollup.RollupOutput[];

        const placeholders = clientPlaceholders();
        for (const output of (Array.isArray(result) ? result : [result]).flatMap((r) => r.output)) {
          if (output.type !== "chunk") continue;
          let code = output.code;
          for (const [placeholder, value] of placeholders) {
            const literal = JSON.stringify(value);
            for (const quote of ['"', "'", "`"])
              code = code.split(`${quote}${placeholder}${quote}`).join(literal);
          }
          this.emitFile({ type: "asset", fileName: output.fileName, source: code });
          if (output.isEntry) entryHref = `/${output.fileName}`;
        }
      },
    },
  };
}
