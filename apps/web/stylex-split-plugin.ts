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

type ParsedVarDecl = {
  name: string | null;
  raw: string;
};

type ParsedVarBlock = {
  source: "pre" | "stylex";
  wrappers: string[];
  selector: string;
  decls: ParsedVarDecl[];
};

type FontFaceBlock = {
  family: string;
  block: string;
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

type ModuleInfoLike = {
  code?: string | null;
  importedIds?: readonly string[];
  dynamicallyImportedIds?: readonly string[];
};

type PluginContextLike = {
  environment?: { name?: string };
  getModuleInfo?: (id: string) => ModuleInfoLike | null;
};

const MANIFEST_PLACEHOLDER = "__STYLEX_CSS_MANIFEST_JSON__";
const INLINE_CSS_PLACEHOLDER = "__STYLEX_INLINE_CSS_JSON__";
const OOS1_MANIFEST_PLACEHOLDER = "__OOS1_CSS_MANIFEST_JSON__";

const OOS1_PAGE_SEEDS = [
  { key: "home", rel: "src/components/prototype/variant-oos1/home-view.tsx" },
  { key: "about", rel: "src/components/prototype/variant-oos1/about-view.tsx" },
  { key: "products", rel: "src/components/prototype/variant-oos1/products-view.tsx" },
  { key: "insights", rel: "src/components/prototype/variant-oos1/insights-view.tsx" },
  { key: "contact", rel: "src/components/prototype/variant-oos1/contact-view.tsx" },
  { key: "news", rel: "src/components/prototype/variant-oos1/news-view.tsx" },
] as const;

const S_FONTS = new Set(["newsreader", "jetbrains mono"]);
const OOS1_HOME_FONTS = new Set(["inter tight", "instrument serif"]);
const OOS1_SUBPAGE_FONTS = new Set(["inter tight"]);
const EMPTY_FONTS = new Set<string>();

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

function splitDeclarations(body: string): ParsedVarDecl[] {
  const decls: ParsedVarDecl[] = [];
  let parenDepth = 0;
  let start = 0;
  const pushSlice = (end: number) => {
    const raw = body.slice(start, end).trim();
    if (!raw) return;
    const colon = raw.indexOf(":");
    if (colon === -1) return;
    const prop = raw.slice(0, colon).trim();
    const val = raw.slice(colon + 1).trim();
    decls.push({
      name: prop.startsWith("--") ? prop : null,
      raw: `${prop}:${val}`,
    });
  };
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < body.length) {
        if (body[i] === "\\") i += 2;
        else if (body[i] === quote) break;
        else i += 1;
      }
      continue;
    }
    if (ch === "(") parenDepth += 1;
    else if (ch === ")") parenDepth -= 1;
    else if (ch === ";" && parenDepth === 0) {
      pushSlice(i);
      start = i + 1;
    }
  }
  pushSlice(body.length);
  return decls;
}

function parseVarBlock(
  block: string,
  source: "pre" | "stylex",
  wrappers: string[],
  out: ParsedVarBlock[],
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
      parseVarBlock(inner, source, nextWrappers, out);
    }
    return;
  }
  out.push({
    source,
    wrappers,
    selector: prelude,
    decls: splitDeclarations(body),
  });
}

function extractFontFamily(block: string): string {
  const match = /font-family\s*:\s*(?:"([^"]+)"|'([^']+)'|([^;}]+))/i.exec(block);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim().toLowerCase();
}

function extractVarRefs(text: string, out: Set<string>): void {
  for (const match of text.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)) {
    const name = match[1];
    if (name) out.add(name);
  }
}

function renderVarBlock(vb: ParsedVarBlock, usedVars: ReadonlySet<string>): string | null {
  const kept = vb.decls.filter((d) => d.name === null || usedVars.has(d.name));
  if (kept.length === 0) return null;
  let css = `${vb.selector}{${kept.map((d) => d.raw).join(";")}}`;
  for (let i = vb.wrappers.length - 1; i >= 0; i -= 1) {
    css = `${vb.wrappers[i]}{${css}}`;
  }
  return css;
}

function pruneVarBlocks(
  varBlocks: ParsedVarBlock[],
  seedTexts: string[],
): { preBlocks: string[]; stylexBlocks: string[]; usedVars: Set<string> } {
  const usedVars = new Set<string>();
  for (const text of seedTexts) {
    extractVarRefs(text, usedVars);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const vb of varBlocks) {
      for (const decl of vb.decls) {
        if (decl.name !== null && !usedVars.has(decl.name)) continue;
        for (const match of decl.raw.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)) {
          const ref = match[1];
          if (ref && !usedVars.has(ref)) {
            usedVars.add(ref);
            changed = true;
          }
        }
      }
    }
  }
  const preBlocks: string[] = [];
  const stylexBlocks: string[] = [];
  for (const vb of varBlocks) {
    const rendered = renderVarBlock(vb, usedVars);
    if (!rendered) continue;
    if (vb.source === "pre") preBlocks.push(rendered);
    else stylexBlocks.push(rendered);
  }
  return { preBlocks, stylexBlocks, usedVars };
}

function replacePlaceholder(bundle: BundleLike, placeholder: string, value: string): void {
  const literal = JSON.stringify(value);
  const doubleQuoted = `"${placeholder}"`;
  const singleQuoted = `'${placeholder}'`;
  const backtickQuoted = `\`${placeholder}\``;
  for (const output of Object.values(bundle)) {
    if (output.type !== "chunk") continue;
    if (!output.code.includes(placeholder)) continue;
    output.code = output.code
      .split(doubleQuoted)
      .join(literal)
      .split(singleQuoted)
      .join(literal)
      .split(backtickQuoted)
      .join(literal);
  }
}

export function stylexSplitPlugin(): Plugin & {
  api: { clientPlaceholders: () => ReadonlyMap<string, string> };
} {
  const appRoot = fileURLToPath(new URL(".", import.meta.url));
  let manifestJson = "";
  let inlineCssJson = "";
  let oos1ManifestJson = "";

  return {
    name: "fenchem-stylex-split",
    apply: "build",
    api: {
      clientPlaceholders: () =>
        new Map([
          [MANIFEST_PLACEHOLDER, manifestJson],
          [OOS1_MANIFEST_PLACEHOLDER, oos1ManifestJson],
          [INLINE_CSS_PLACEHOLDER, "{}"],
        ]),
    },
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, rawBundle) {
        const bundle = rawBundle as unknown as BundleLike;
        const pluginCtx = this as unknown as PluginContextLike;
        const envName = pluginCtx.environment?.name;

        const cssAsset = Object.values(bundle).find(
          (item): item is OutputAssetLike =>
            item.type === "asset" &&
            item.fileName.endsWith(".css") &&
            typeof item.source === "string" &&
            item.source.includes("@layer priority1"),
        );

        if (envName === "ssr" || !cssAsset) {
          if (manifestJson) {
            replacePlaceholder(bundle, MANIFEST_PLACEHOLDER, manifestJson);
          }
          if (oos1ManifestJson) {
            replacePlaceholder(bundle, OOS1_MANIFEST_PLACEHOLDER, oos1ManifestJson);
          }
          if (inlineCssJson) {
            replacePlaceholder(
              bundle,
              INLINE_CSS_PLACEHOLDER,
              envName === "ssr" ? inlineCssJson : "{}",
            );
          }
          return;
        }

        const fullCss = cssAsset.source as string;
        const layerIdx = fullCss.indexOf("@layer priority1");
        const preCss = fullCss.slice(0, layerIdx);
        const stylexCss = fullCss.slice(layerIdx);

        const fontFaceBlocks: FontFaceBlock[] = [];
        const allVarBlocks: ParsedVarBlock[] = [];
        const baseStaticBlocks: string[] = [];

        for (const block of splitCssBlocks(preCss)) {
          if (block.startsWith("@font-face")) {
            fontFaceBlocks.push({ family: extractFontFamily(block), block });
            continue;
          }
          const brace = block.indexOf("{");
          const prelude = brace === -1 ? "" : block.slice(0, brace).trim();
          if (prelude === ":root" || prelude === ".dark") {
            parseVarBlock(block, "pre", [], allVarBlocks);
            continue;
          }
          baseStaticBlocks.push(block);
        }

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
            parseVarBlock(block, "stylex", [], allVarBlocks);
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
        const resolvedToModIds = new Map<string, string[]>();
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
            const list = resolvedToModIds.get(resolvedId);
            if (list) list.push(modId);
            else resolvedToModIds.set(resolvedId, [modId]);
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

        const collectClosure = (
          seedFiles: string[],
          extraBlocked?: ReadonlySet<string>,
        ): { classes: Set<string>; chunkNames: string[] } => {
          const visited = new Set<string>();
          const queue: string[] = [];
          for (const file of seedFiles) {
            const chunkName = moduleToChunk.get(path.resolve(file));
            if (
              chunkName &&
              !blockedClosureChunks.has(chunkName) &&
              !extraBlocked?.has(chunkName) &&
              !visited.has(chunkName)
            ) {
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
              if (!blockedClosureChunks.has(dep) && !extraBlocked?.has(dep) && !visited.has(dep)) {
                visited.add(dep);
                queue.push(dep);
              }
            }
          }
          const classes = new Set<string>();
          const chunkNames = [...visited];
          for (const chunkName of chunkNames) {
            const set = chunkClasses.get(chunkName);
            if (!set) continue;
            for (const cls of set) classes.add(cls);
          }
          return { classes, chunkNames };
        };

        const collectModuleClasses = (
          seedFiles: string[],
          blockedFiles?: ReadonlySet<string>,
        ): Set<string> | null => {
          const getInfo = pluginCtx.getModuleInfo;
          if (!getInfo) return null;
          const visited = new Set<string>();
          const queue: string[] = [];
          const isBlocked = (id: string) => {
            const clean = id.split("?")[0] ?? "";
            if (!clean.startsWith("/")) return false;
            const resolved = path.resolve(clean);
            return resolved === variantsModulePath || Boolean(blockedFiles?.has(resolved));
          };
          for (const file of seedFiles) {
            const resolved = path.resolve(file);
            for (const modId of resolvedToModIds.get(resolved) ?? [resolved]) {
              if (!isBlocked(modId) && !visited.has(modId)) {
                visited.add(modId);
                queue.push(modId);
              }
            }
          }
          const classes = new Set<string>();
          let foundCode = false;
          while (queue.length > 0) {
            const current = queue.shift();
            if (!current) continue;
            const info = getInfo.call(this, current);
            if (!info) continue;
            if (typeof info.code === "string" && info.code.length > 0) {
              foundCode = true;
              for (const match of info.code.matchAll(/\bx[a-z0-9]{4,}\b/g)) {
                const token = match[0];
                if (allStylexClasses.has(token)) classes.add(token);
              }
            }
            for (const dep of [
              ...(info.importedIds ?? []),
              ...(info.dynamicallyImportedIds ?? []),
            ]) {
              if (!isBlocked(dep) && !visited.has(dep)) {
                visited.add(dep);
                queue.push(dep);
              }
            }
          }
          return foundCode && classes.size > 0 ? classes : null;
        };

        const intersectSets = (a: Set<string>, b: Set<string> | null): Set<string> => {
          if (!b) return a;
          const out = new Set<string>();
          for (const item of a) {
            if (b.has(item)) out.add(item);
          }
          return out;
        };

        const emittedByHash = new Map<string, string>();
        const emitAsset = (slug: string, minified: string): string => {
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
          return emitAsset(slug, minified);
        };

        const buildPrunedSheet = (params: {
          slug: string;
          usedClasses: Set<string>;
          includeBaseResets: boolean;
          allowedFonts: ReadonlySet<string>;
        }): { href: string; css: string } | undefined => {
          const { slug, usedClasses, includeBaseResets, allowedFonts } = params;
          const matchedUnlayered = filterRulesForClasses(unlayeredRules, usedClasses);
          const matchedLayered: string[] = [];
          for (const group of layerGroups) {
            const matched = filterRulesForClasses(group.rules, usedClasses);
            if (matched.length > 0) {
              matchedLayered.push(`${group.header}{${matched.join("")}}`);
            }
          }
          const rulesText = `${matchedUnlayered.join("")}${matchedLayered.join("")}`;
          if (!rulesText) return undefined;

          const kfBlocks: string[] = [];
          for (const [kfName, kfBlock] of keyframesMap) {
            if (rulesText.includes(kfName)) {
              kfBlocks.push(kfBlock);
            }
          }

          const seedTexts: string[] = [rulesText, ...kfBlocks];
          if (includeBaseResets) seedTexts.push(...baseStaticBlocks);

          const { preBlocks, stylexBlocks, usedVars } = pruneVarBlocks(allVarBlocks, seedTexts);

          const keptProps: string[] = [];
          for (const propBlock of propertyBlocks) {
            const match = /^@property\s+(--[A-Za-z0-9_-]+)/.exec(propBlock);
            const propName = match?.[1];
            if (propName && (usedVars.has(propName) || rulesText.includes(propName))) {
              keptProps.push(propBlock);
            }
          }

          const keptFonts: string[] = [];
          if (allowedFonts.size > 0) {
            for (const ff of fontFaceBlocks) {
              if (allowedFonts.has(ff.family)) {
                keptFonts.push(ff.block);
              }
            }
          }

          const parts = includeBaseResets
            ? [
                preBlocks.join(""),
                baseStaticBlocks.join(""),
                keptFonts.join(""),
                layerOrderDecl,
                keptProps.join(""),
                kfBlocks.join(""),
                stylexBlocks.join(""),
                rulesText,
              ]
            : [
                preBlocks.join(""),
                layerOrderDecl,
                keptProps.join(""),
                kfBlocks.join(""),
                stylexBlocks.join(""),
                rulesText,
              ];

          const minified = minifyCss(parts.join(""), `stylex-${slug}.css`);
          const href = emitAsset(slug, minified);
          return { href, css: minified };
        };

        const variantsManifest: Record<string, string> = {};
        const oos1PagesManifest: Record<string, string> = {};
        const inlineCssMap: Record<string, string> = {};

        const variantSeeds = discoverVariantSeeds(appRoot);
        for (const [variantKey, seedFiles] of variantSeeds) {
          if (variantKey === "s" || variantKey === "oos1") continue;
          const { classes } = collectClosure(seedFiles);
          const href = emitSplitSheet(variantKey, classes);
          if (href) variantsManifest[variantKey] = href;
        }

        const sSeeds = variantSeeds.get("s");
        if (sSeeds) {
          const chunkResult = collectClosure(sSeeds);
          const modClasses = collectModuleClasses(sSeeds);
          const built = buildPrunedSheet({
            slug: "s",
            usedClasses: intersectSets(chunkResult.classes, modClasses),
            includeBaseResets: true,
            allowedFonts: S_FONTS,
          });
          if (built) {
            variantsManifest.s = built.href;
            inlineCssMap.s = built.css;
          }
        }

        const oos1ShellFile = path.resolve(
          appRoot,
          "src/components/prototype/variant-oos1/index.tsx",
        );
        const oos1ShellChunk = moduleToChunk.get(oos1ShellFile);
        const dialogFile = path.resolve(
          appRoot,
          "src/components/prototype/contact-dialog-lab/variants/split.tsx",
        );
        const dialogChunk = moduleToChunk.get(dialogFile);

        const oos1PageChunks = new Map<string, { file: string; chunk: string | undefined }>();
        for (const entry of OOS1_PAGE_SEEDS) {
          const file = path.resolve(appRoot, entry.rel);
          oos1PageChunks.set(entry.key, { file, chunk: moduleToChunk.get(file) });
        }

        for (const entry of OOS1_PAGE_SEEDS) {
          const info = oos1PageChunks.get(entry.key);
          if (!info) continue;
          const blockedFiles = new Set<string>([dialogFile]);
          const blockedChunks = new Set<string>();
          if (dialogChunk) blockedChunks.add(dialogChunk);
          for (const [otherKey, otherInfo] of oos1PageChunks) {
            if (otherKey !== entry.key) {
              blockedFiles.add(otherInfo.file);
              if (otherInfo.chunk && otherInfo.chunk !== info.chunk) {
                blockedChunks.add(otherInfo.chunk);
              }
            }
          }
          const chunkResult = collectClosure([oos1ShellFile, info.file], blockedChunks);
          const modClasses = collectModuleClasses([oos1ShellFile, info.file], blockedFiles);
          const built = buildPrunedSheet({
            slug: `oos1-${entry.key}`,
            usedClasses: intersectSets(chunkResult.classes, modClasses),
            includeBaseResets: true,
            allowedFonts: entry.key === "home" ? OOS1_HOME_FONTS : OOS1_SUBPAGE_FONTS,
          });
          if (built) {
            oos1PagesManifest[entry.key] = built.href;
            inlineCssMap[`oos1:${entry.key}`] = built.css;
          }
        }

        if (oos1PagesManifest.home) {
          variantsManifest.oos1 = oos1PagesManifest.home;
        }

        if (fs.existsSync(dialogFile)) {
          const dialogBlockedFiles = new Set<string>([oos1ShellFile]);
          const dialogBlockedChunks = new Set<string>();
          if (oos1ShellChunk) dialogBlockedChunks.add(oos1ShellChunk);
          for (const otherInfo of oos1PageChunks.values()) {
            dialogBlockedFiles.add(otherInfo.file);
            if (otherInfo.chunk && otherInfo.chunk !== dialogChunk) {
              dialogBlockedChunks.add(otherInfo.chunk);
            }
          }
          const chunkResult = collectClosure([dialogFile], dialogBlockedChunks);
          const modClasses = collectModuleClasses([dialogFile], dialogBlockedFiles);
          const built = buildPrunedSheet({
            slug: "oos1-dialog",
            usedClasses: intersectSets(chunkResult.classes, modClasses),
            includeBaseResets: false,
            allowedFonts: EMPTY_FONTS,
          });
          if (built) {
            oos1PagesManifest.dialog = built.href;
          }
        }

        const routesManifest: Record<string, string> = {};
        const styleAuditFile = path.resolve(appRoot, "src/routes/style-audit.tsx");
        if (fs.existsSync(styleAuditFile)) {
          const { classes } = collectClosure([styleAuditFile]);
          const href = emitSplitSheet("route-style-audit", classes);
          if (href) routesManifest["/style-audit"] = href;
        }

        manifestJson = JSON.stringify({
          variants: variantsManifest,
          routes: routesManifest,
          oos1Pages: oos1PagesManifest,
        });
        oos1ManifestJson = JSON.stringify(oos1PagesManifest);
        inlineCssJson = JSON.stringify(inlineCssMap);
        replacePlaceholder(bundle, MANIFEST_PLACEHOLDER, manifestJson);
        replacePlaceholder(bundle, OOS1_MANIFEST_PLACEHOLDER, oos1ManifestJson);
        replacePlaceholder(bundle, INLINE_CSS_PLACEHOLDER, "{}");
      },
    },
  };
}
