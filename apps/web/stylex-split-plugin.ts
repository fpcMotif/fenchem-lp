import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { transform } from "lightningcss";
import type { Plugin } from "vite";

type ParsedAtomicRule = {
  wrappers: string[];
  selector: string;
  body: string;
  classes: string[];
};

type LayerGroup = {
  header: string;
  rules: ParsedAtomicRule[];
};

type OutputChunkLike = {
  type: "chunk";
  fileName: string;
  code: string;
  isEntry: boolean;
  facadeModuleId: string | null;
  imports: string[];
  dynamicImports: string[];
  modules: { [moduleId: string]: object };
};

type OutputAssetLike = {
  type: "asset";
  fileName: string;
  source: string | Uint8Array;
};

type BundleLike = Record<string, OutputChunkLike | OutputAssetLike>;

const MANIFEST_PLACEHOLDER = "__STYLEX_CSS_MANIFEST_JSON__";

function splitCssBlocks(src: string): string[] {
  const blocks: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < src.length) {
        if (src[i] === "\\") i += 2;
        else if (src[i] === quote) break;
        else i += 1;
      }
      continue;
    }
    if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        const block = src.slice(start, i + 1).trim();
        if (block) blocks.push(block);
        start = i + 1;
      }
    } else if (ch === ";" && depth === 0) {
      const block = src.slice(start, i + 1).trim();
      if (block) blocks.push(block);
      start = i + 1;
    }
  }
  return blocks;
}

function splitTopLevelCommas(selectorList: string): string[] {
  const parts: string[] = [];
  let parenDepth = 0;
  let bracketDepth = 0;
  let start = 0;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < selectorList.length) {
        if (selectorList[i] === "\\") i += 2;
        else if (selectorList[i] === quote) break;
        else i += 1;
      }
      continue;
    }
    if (ch === "(") parenDepth += 1;
    else if (ch === ")") parenDepth -= 1;
    else if (ch === "[") bracketDepth += 1;
    else if (ch === "]") bracketDepth -= 1;
    else if (ch === "," && parenDepth === 0 && bracketDepth === 0) {
      const part = selectorList.slice(start, i).trim();
      if (part) parts.push(part);
      start = i + 1;
    }
  }
  const tail = selectorList.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function extractSelectorClasses(selector: string): string[] {
  const seen = new Set<string>();
  for (const match of selector.matchAll(/\.([A-Za-z0-9_-]+)/g)) {
    const cls = match[1];
    if (cls && cls !== "x-default-marker") {
      seen.add(cls);
    }
  }
  return [...seen];
}

function parseRuleBlock(
  block: string,
  wrappers: string[],
  out: ParsedAtomicRule[],
  allClasses: Set<string>,
): void {
  const brace = block.indexOf("{");
  if (brace === -1) return;
  const prelude = block.slice(0, brace).trim();
  const body = block.slice(brace + 1, -1);
  if (
    prelude.startsWith("@media") ||
    prelude.startsWith("@supports") ||
    prelude.startsWith("@container")
  ) {
    const nextWrappers = [...wrappers, prelude];
    for (const inner of splitCssBlocks(body)) {
      parseRuleBlock(inner, nextWrappers, out, allClasses);
    }
    return;
  }
  for (const selector of splitTopLevelCommas(prelude)) {
    const classes = extractSelectorClasses(selector);
    for (const cls of classes) allClasses.add(cls);
    out.push({ wrappers, selector, body, classes });
  }
}

function renderRule(rule: ParsedAtomicRule): string {
  let css = `${rule.selector}{${rule.body}}`;
  for (let i = rule.wrappers.length - 1; i >= 0; i -= 1) {
    css = `${rule.wrappers[i]}{${css}}`;
  }
  return css;
}

function filterRulesForClasses(
  rules: ParsedAtomicRule[],
  usedClasses: Set<string>,
  excludeClasses?: Set<string>,
): string[] {
  const matched: string[] = [];
  for (const rule of rules) {
    if (rule.classes.length === 0) continue;
    const isUsed = rule.classes.some((cls) => usedClasses.has(cls));
    if (!isUsed) continue;
    if (excludeClasses && rule.classes.every((cls) => excludeClasses.has(cls))) continue;
    matched.push(renderRule(rule));
  }
  return matched;
}

function minifyCss(css: string, filename: string): string {
  const result = transform({
    filename,
    code: Buffer.from(css),
    minify: true,
  });
  return Buffer.from(result.code).toString("utf8");
}

function resolveTsFile(baseDir: string, relPath: string): string | null {
  const raw = path.resolve(baseDir, relPath);
  const candidates = [
    raw,
    `${raw}.tsx`,
    `${raw}.ts`,
    path.join(raw, "index.tsx"),
    path.join(raw, "index.ts"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function discoverVariantSeeds(appRoot: string): Map<string, string[]> {
  const protoDir = path.join(appRoot, "src/components/prototype");
  const variantsFile = path.join(protoDir, "variants.ts");
  const source = fs.readFileSync(variantsFile, "utf8");
  const seeds = new Map<string, string[]>();

  const pageRe = /page\(\s*"([a-z0-9]+)"[\s\S]*?import\("([^"]+)"\)/g;
  for (const match of source.matchAll(pageRe)) {
    const key = match[1];
    const rel = match[2];
    if (!key || !rel) continue;
    const resolved = resolveTsFile(protoDir, rel);
    if (resolved) seeds.set(key, [resolved]);
  }

  const oos1Dir = path.join(protoDir, "variant-oos1");
  const oos1Shell = path.join(oos1Dir, "index.tsx");
  const productsView = path.join(oos1Dir, "products-view.tsx");

  const aboutsDir = path.join(oos1Dir, "abouts");
  if (fs.existsSync(aboutsDir)) {
    for (const entry of fs.readdirSync(aboutsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const aboutView = path.join(aboutsDir, entry.name, "about-view.tsx");
      if (fs.existsSync(aboutView)) {
        seeds.set(entry.name, [oos1Shell, aboutView]);
      }
    }
  }

  const productsDir = path.join(oos1Dir, "products");
  if (fs.existsSync(productsDir)) {
    for (const entry of fs.readdirSync(productsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const catalog = path.join(productsDir, entry.name, "catalog.tsx");
      if (!fs.existsSync(catalog)) continue;
      const list = [oos1Shell, productsView, catalog];
      const solutions = path.join(productsDir, entry.name, "solutions.tsx");
      if (fs.existsSync(solutions)) list.push(solutions);
      seeds.set(entry.name, list);
    }
  }

  return seeds;
}

function replaceManifestPlaceholder(bundle: BundleLike, manifestJson: string): void {
  const literal = JSON.stringify(manifestJson);
  const doubleQuoted = `"${MANIFEST_PLACEHOLDER}"`;
  const singleQuoted = `'${MANIFEST_PLACEHOLDER}'`;
  const backtickQuoted = `\`${MANIFEST_PLACEHOLDER}\``;
  for (const output of Object.values(bundle)) {
    if (output.type !== "chunk") continue;
    if (!output.code.includes(MANIFEST_PLACEHOLDER)) continue;
    output.code = output.code
      .split(doubleQuoted)
      .join(literal)
      .split(singleQuoted)
      .join(literal)
      .split(backtickQuoted)
      .join(literal);
  }
}

export function stylexSplitPlugin(): Plugin {
  const appRoot = fileURLToPath(new URL(".", import.meta.url));
  let manifestJson = "";

  return {
    name: "fenchem-stylex-split",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, rawBundle) {
        const bundle = rawBundle as unknown as BundleLike;
        const envName = (this as unknown as { environment?: { name?: string } }).environment?.name;

        const cssAsset = Object.values(bundle).find(
          (item): item is OutputAssetLike =>
            item.type === "asset" &&
            item.fileName.endsWith(".css") &&
            typeof item.source === "string" &&
            item.source.includes("@layer priority1"),
        );

        if (envName === "ssr" || !cssAsset) {
          if (manifestJson) {
            replaceManifestPlaceholder(bundle, manifestJson);
          }
          return;
        }

        const fullCss = cssAsset.source as string;
        const layerIdx = fullCss.indexOf("@layer priority1");
        const preCss = fullCss.slice(0, layerIdx);
        const stylexCss = fullCss.slice(layerIdx);

        const topBlocks = splitCssBlocks(stylexCss);
        let layerOrderDecl = "";
        const propertyBlocks: string[] = [];
        const rootBlocks: string[] = [];
        const keyframesMap = new Map<string, string>();
        const unlayeredRules: ParsedAtomicRule[] = [];
        const layerGroups: LayerGroup[] = [];
        const allStylexClasses = new Set<string>();

        for (const block of topBlocks) {
          if (block.startsWith("@layer priority") && !block.includes("{")) {
            layerOrderDecl = block;
            continue;
          }
          if (block.startsWith("@property ")) {
            propertyBlocks.push(block);
            continue;
          }
          if (block.startsWith("@keyframes ")) {
            const nameMatch = /^@keyframes\s+([^\s{]+)/.exec(block);
            if (nameMatch?.[1]) {
              keyframesMap.set(nameMatch[1], block);
            }
            continue;
          }
          if (block.includes(":root")) {
            rootBlocks.push(block);
            continue;
          }
          if (block.startsWith("@layer priority") && block.includes("{")) {
            const brace = block.indexOf("{");
            const header = block.slice(0, brace).trim();
            const inner = block.slice(brace + 1, -1);
            const rules: ParsedAtomicRule[] = [];
            for (const sub of splitCssBlocks(inner)) {
              parseRuleBlock(sub, [], rules, allStylexClasses);
            }
            layerGroups.push({ header, rules });
            continue;
          }
          parseRuleBlock(block, [], unlayeredRules, allStylexClasses);
        }

        const chunksByFile = new Map<string, OutputChunkLike>();
        const moduleToChunk = new Map<string, string>();
        const variantsModulePath = path.resolve(appRoot, "src/components/prototype/variants.ts");
        const blockedClosureChunks = new Set<string>();

        for (const output of Object.values(bundle)) {
          if (output.type !== "chunk") continue;
          chunksByFile.set(output.fileName, output);
          if (output.isEntry) blockedClosureChunks.add(output.fileName);
          if (output.facadeModuleId) {
            const cleanFacade = path.resolve(output.facadeModuleId.split("?")[0] ?? "");
            moduleToChunk.set(cleanFacade, output.fileName);
          }
          for (const modId of Object.keys(output.modules)) {
            const cleanId = modId.split("?")[0] ?? "";
            if (!cleanId.startsWith("/")) continue;
            const resolvedId = path.resolve(cleanId);
            moduleToChunk.set(resolvedId, output.fileName);
            if (resolvedId === variantsModulePath) {
              blockedClosureChunks.add(output.fileName);
            }
          }
        }

        const chunkClasses = new Map<string, Set<string>>();
        for (const [fileName, chunk] of chunksByFile) {
          const found = new Set<string>();
          for (const match of chunk.code.matchAll(/\bx[a-z0-9]{4,}\b/g)) {
            const token = match[0];
            if (allStylexClasses.has(token)) found.add(token);
          }
          chunkClasses.set(fileName, found);
        }

        const baseClosure = new Set<string>();
        const baseQueue: string[] = [];
        for (const chunk of chunksByFile.values()) {
          if (chunk.isEntry) {
            baseClosure.add(chunk.fileName);
            baseQueue.push(chunk.fileName);
          }
        }
        while (baseQueue.length > 0) {
          const current = baseQueue.shift();
          if (!current) continue;
          const chunk = chunksByFile.get(current);
          if (!chunk) continue;
          for (const imp of chunk.imports) {
            if (!baseClosure.has(imp)) {
              baseClosure.add(imp);
              baseQueue.push(imp);
            }
          }
        }

        const baseClasses = new Set<string>();
        for (const fileName of baseClosure) {
          const set = chunkClasses.get(fileName);
          if (!set) continue;
          for (const cls of set) baseClasses.add(cls);
        }

        const baseUnlayered = filterRulesForClasses(unlayeredRules, baseClasses);
        const baseLayeredParts: string[] = [];
        for (const group of layerGroups) {
          const matched = filterRulesForClasses(group.rules, baseClasses);
          if (matched.length > 0) {
            baseLayeredParts.push(`${group.header}{${matched.join("")}}`);
          }
        }
        const baseRulesText = `${baseUnlayered.join("")}${baseLayeredParts.join("")}`;
        const baseKeyframes = new Set<string>();
        const baseKeyframeBlocks: string[] = [];
        for (const [kfName, kfBlock] of keyframesMap) {
          if (baseRulesText.includes(kfName)) {
            baseKeyframes.add(kfName);
            baseKeyframeBlocks.push(kfBlock);
          }
        }

        const rawBaseCss = [
          preCss,
          layerOrderDecl,
          propertyBlocks.join(""),
          baseKeyframeBlocks.join(""),
          rootBlocks.join(""),
          baseRulesText,
        ].join("");
        cssAsset.source = minifyCss(rawBaseCss, cssAsset.fileName);

        const collectClosureClasses = (seedFiles: string[]): Set<string> => {
          const visited = new Set<string>();
          const queue: string[] = [];
          for (const file of seedFiles) {
            const chunkName = moduleToChunk.get(path.resolve(file));
            if (chunkName && !blockedClosureChunks.has(chunkName) && !visited.has(chunkName)) {
              visited.add(chunkName);
              queue.push(chunkName);
            }
          }
          while (queue.length > 0) {
            const current = queue.shift();
            if (!current) continue;
            const chunk = chunksByFile.get(current);
            if (!chunk) continue;
            for (const dep of [...chunk.imports, ...chunk.dynamicImports]) {
              if (!blockedClosureChunks.has(dep) && !visited.has(dep)) {
                visited.add(dep);
                queue.push(dep);
              }
            }
          }
          const classes = new Set<string>();
          for (const chunkName of visited) {
            const set = chunkClasses.get(chunkName);
            if (!set) continue;
            for (const cls of set) classes.add(cls);
          }
          return classes;
        };

        const emittedByHash = new Map<string, string>();
        const emitSplitSheet = (slug: string, usedClasses: Set<string>): string | undefined => {
          const matchedUnlayered = filterRulesForClasses(unlayeredRules, usedClasses, baseClasses);
          const matchedLayered: string[] = [];
          for (const group of layerGroups) {
            const matched = filterRulesForClasses(group.rules, usedClasses, baseClasses);
            if (matched.length > 0) {
              matchedLayered.push(`${group.header}{${matched.join("")}}`);
            }
          }
          const rulesText = `${matchedUnlayered.join("")}${matchedLayered.join("")}`;
          if (!rulesText) return undefined;

          const kfBlocks: string[] = [];
          for (const [kfName, kfBlock] of keyframesMap) {
            if (!baseKeyframes.has(kfName) && rulesText.includes(kfName)) {
              kfBlocks.push(kfBlock);
            }
          }
          const minified = minifyCss(`${kfBlocks.join("")}${rulesText}`, `stylex-${slug}.css`);
          const hash = crypto.createHash("sha256").update(minified).digest("hex").slice(0, 8);
          const existing = emittedByHash.get(hash);
          if (existing) return existing;

          const fileName = `assets/stylex-${slug}-${hash}.css`;
          this.emitFile({
            type: "asset",
            fileName,
            source: minified,
          });
          const href = `/${fileName}`;
          emittedByHash.set(hash, href);
          return href;
        };

        const variantsManifest: Record<string, string> = {};
        const variantSeeds = discoverVariantSeeds(appRoot);
        for (const [variantKey, seedFiles] of variantSeeds) {
          const used = collectClosureClasses(seedFiles);
          const href = emitSplitSheet(variantKey, used);
          if (href) variantsManifest[variantKey] = href;
        }

        const routesManifest: Record<string, string> = {};
        const styleAuditFile = path.resolve(appRoot, "src/routes/style-audit.tsx");
        if (fs.existsSync(styleAuditFile)) {
          const used = collectClosureClasses([styleAuditFile]);
          const href = emitSplitSheet("route-style-audit", used);
          if (href) routesManifest["/style-audit"] = href;
        }

        manifestJson = JSON.stringify({
          variants: variantsManifest,
          routes: routesManifest,
        });
        replaceManifestPlaceholder(bundle, manifestJson);
      },
    },
  };
}
