import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
import type { NodePath } from "@babel/traverse";
import type * as t from "@babel/types";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const traverse: typeof _traverse =
  (_traverse as unknown as { default?: typeof _traverse }).default ?? _traverse;

const OOS1_DIR = "apps/web/src/components/prototype/variant-oos1";
const RADIUS_PROPS = new Set([
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomLeftRadius",
  "borderBottomRightRadius",
  "borderStartStartRadius",
  "borderStartEndRadius",
  "borderEndStartRadius",
  "borderEndEndRadius",
]);
const BACKDROP_PROPS = new Set(["backdropFilter", "WebkitBackdropFilter"]);
const BLACK_RGBA = /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,/i;

export interface Oos1TokenFinding {
  file: string;
  line: number;
  rule: string;
  message: string;
}

function liveOos1Files(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const fullPath = join(dir, name);
    if (statSync(fullPath).isDirectory()) continue;
    if (!/\.tsx?$/.test(name) || name.endsWith(".d.ts") || /\.test\.tsx?$/.test(name)) continue;
    files.push(fullPath);
  }
  return files.sort();
}

function propertyName(key: t.ObjectProperty["key"], computed: boolean): string | undefined {
  if (computed) return undefined;
  if (key.type === "Identifier") return key.name;
  if (key.type === "StringLiteral") return key.value;
  return undefined;
}

function staticStringValue(node: t.Node): string | undefined {
  if (node.type === "StringLiteral") return node.value;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis.map((q) => q.value.cooked ?? q.value.raw).join("");
  }
  return undefined;
}

function isTokenMember(node: t.Node, allowedBases: Set<string>): boolean {
  return (
    node.type === "MemberExpression" &&
    node.object.type === "Identifier" &&
    allowedBases.has(node.object.name)
  );
}

function checkStyleValue(
  node: t.Node,
  allowedBases: Set<string>,
  onViolation: (line: number, value: string | undefined) => void,
): void {
  if (node.type === "NullLiteral") return;
  if (node.type === "ObjectExpression") {
    for (const prop of node.properties) {
      if (prop.type === "ObjectProperty") {
        checkStyleValue(prop.value, allowedBases, onViolation);
      } else {
        onViolation(prop.loc?.start.line ?? 1, undefined);
      }
    }
    return;
  }
  if (isTokenMember(node, allowedBases)) return;
  onViolation(node.loc?.start.line ?? 1, staticStringValue(node));
}

export function auditOos1File(file: string): Oos1TokenFinding[] {
  const findings: Oos1TokenFinding[] = [];
  const ast = parse(readFileSync(file, "utf8"), {
    sourceType: "module",
    plugins: ["typescript", "jsx"],
  });

  const isTokensFile = basename(file) === "tokens.stylex.ts";
  const radiusTokenBases = new Set<string>();
  const shadowTokenBases = new Set<string>();

  traverse(ast, {
    ImportDeclaration(path: NodePath<t.ImportDeclaration>) {
      const source = path.node.source.value;
      for (const spec of path.node.specifiers) {
        if (spec.type !== "ImportSpecifier") continue;
        const imported =
          spec.imported.type === "Identifier" ? spec.imported.name : spec.imported.value;
        if (source === "@fenchem-lp/ui/tokens.stylex") {
          if (imported === "radii") radiusTokenBases.add(spec.local.name);
          if (imported === "shadows") shadowTokenBases.add(spec.local.name);
        } else if (source === "./tokens.stylex") {
          if (imported === "shape") radiusTokenBases.add(spec.local.name);
          if (imported === "elevation") shadowTokenBases.add(spec.local.name);
        }
      }
    },

    VariableDeclarator(path: NodePath<t.VariableDeclarator>) {
      if (!isTokensFile) return;
      if (path.node.id.type !== "Identifier" || path.node.id.name !== "elevation") return;
      path.traverse({
        StringLiteral(strPath: NodePath<t.StringLiteral>) {
          if (BLACK_RGBA.test(strPath.node.value)) {
            findings.push({
              file,
              line: strPath.node.loc?.start.line ?? 1,
              rule: "no-black-shadow",
              message: `Black rgba(0, 0, 0, ...) shadow is forbidden in OOS1 elevation tokens.`,
            });
          }
        },
        TemplateLiteral(tplPath: NodePath<t.TemplateLiteral>) {
          const text = tplPath.node.quasis.map((q) => q.value.raw).join("");
          if (BLACK_RGBA.test(text)) {
            findings.push({
              file,
              line: tplPath.node.loc?.start.line ?? 1,
              rule: "no-black-shadow",
              message: `Black rgba(0, 0, 0, ...) shadow is forbidden in OOS1 elevation tokens.`,
            });
          }
        },
      });
    },

    ObjectProperty(path: NodePath<t.ObjectProperty>) {
      if (isTokensFile) return;
      const key = propertyName(path.node.key, path.node.computed);
      if (!key) return;
      const line = path.node.loc?.start.line ?? 1;

      if (BACKDROP_PROPS.has(key)) {
        findings.push({
          file,
          line,
          rule: "no-backdrop-filter",
          message: `"${key}" glassmorphism is forbidden in OOS1 (use solid colors.paper with 1px hairline).`,
        });
        return;
      }

      if (RADIUS_PROPS.has(key)) {
        checkStyleValue(path.node.value, radiusTokenBases, (violationLine) => {
          findings.push({
            file,
            line: violationLine,
            rule: "radii-token-required",
            message: `"${key}" must reference shared radii from @fenchem-lp/ui/tokens.stylex (or allowlisted shape token from ./tokens.stylex).`,
          });
        });
        return;
      }

      if (key === "boxShadow") {
        checkStyleValue(path.node.value, shadowTokenBases, (violationLine, rawValue) => {
          if (rawValue && BLACK_RGBA.test(rawValue)) {
            findings.push({
              file,
              line: violationLine,
              rule: "no-black-shadow",
              message: `Black rgba(0, 0, 0, ...) boxShadow is forbidden in OOS1; use cobalt elevation tokens from ./tokens.stylex.`,
            });
          } else {
            findings.push({
              file,
              line: violationLine,
              rule: "elevation-token-required",
              message: `"boxShadow" must reference elevation tokens from ./tokens.stylex (or shadows from @fenchem-lp/ui/tokens.stylex).`,
            });
          }
        });
      }
    },
  });

  return findings;
}

export function runOos1TokenAudit(files?: string[]): Oos1TokenFinding[] {
  const targets = files && files.length > 0 ? files : liveOos1Files(OOS1_DIR);
  return targets.flatMap(auditOos1File);
}

if (import.meta.main) {
  const args = process.argv.slice(2).filter((file) => /\.tsx?$/.test(file));
  const findings = runOos1TokenAudit(args.length > 0 ? args : undefined);
  for (const { file, line, rule, message } of findings) {
    console.error(`${file}:${line} [${rule}] ${message}`);
  }
  if (findings.length > 0) process.exit(1);
}
