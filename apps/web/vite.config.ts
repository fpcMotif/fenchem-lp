import { fileURLToPath } from "node:url";

import { cloudflare } from "@cloudflare/vite-plugin";
import stylexRs from "@stylexswc/unplugin/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { oos1PreactPlugin } from "./oos1-preact-plugin";
import { stylexSplitPlugin } from "./stylex-split-plugin";

const stylexOptions: Parameters<typeof stylexRs>[0] = {
  // Build: splice the atomic CSS into src/index.css at the `@stylex;` marker
  // (deterministic single stylesheet). Dev: rolldown-vite serves raw <link>
  // CSS straight from disk, bypassing plugin load hooks, so placeholder
  // inlining never reaches the browser — instead __root.tsx links
  // /stylex.css, which this plugin's dev middleware fills with the
  // collected rules (same pattern as the old /virtual:stylex.css).
  useCssPlaceholder: process.env.NODE_ENV === "production",
  useCSSLayers: true,
  rsOptions: {
    dev: process.env.NODE_ENV !== "production",
    runtimeInjection: false,
    enableInlinedConditionalMerge: true,
    treeshakeCompensation: true,
    enableDebugClassNames: false,
    enableDevClassNames: false,
    unstable_moduleResolution: {
      type: "commonJS",
      rootDir: fileURLToPath(new URL("../..", import.meta.url)),
    },
  },
};

const stylexSplit = stylexSplitPlugin();

export default defineConfig({
  server: {
    port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3001,
    host: true,
    allowedHosts: [".localhost", "localhost", "127.0.0.1"],
  },
  resolve: {
    tsconfigPaths: true,
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              includeDependenciesRecursively: false,
              minSize: 16000,
              groups: [
                {
                  name: "vendor-react",
                  test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                  priority: 50,
                },
                {
                  name: "vendor-motion",
                  test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
                  priority: 45,
                },
                {
                  name: "vendor-lucide",
                  test: /(node_modules[\\/]lucide-react[\\/]|apps[\\/]web[\\/]src[\\/]components[\\/](landing[\\/]inquiry-href\.ts$|prototype[\\/](motion-constants|use-reduced-motion)\.[tj]sx?$|prototype[\\/]shared[\\/]current-year\.tsx$))/,
                  priority: 40,
                  minSize: 0,
                },
                {
                  name: "oos1-core",
                  test: /(packages[\\/]ui[\\/]src[\\/]tokens\.stylex\.ts$|apps[\\/]web[\\/]src[\\/](lib[\\/](oos1-search|oos1-css-manifest)\.ts$|components[\\/]prototype[\\/](shared[\\/](flow|collapse|footer-content|use-in-view|intro)\.[tj]sx?$|variant-oos1[\\/](index|shell-content|tokens\.stylex|rise-reveal|contact-cta|subpage-kit|use-active-section|balanced-columns)\.[tj]sx?$)))/,
                  priority: 35,
                  minSize: 0,
                },
                {
                  name: "oos1-home",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/](hero-grade\.tsx$|shared[\\/](product-summary|news-accordion|liquid-image|webgl)\.[tj]sx?$|variant-oos1[\\/](home-view|content|hero-blob-twist)\.[tj]sx?$)/,
                  priority: 30,
                  minSize: 0,
                },
                {
                  name: "oos1-about",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/](shared[\\/]lightbox-stage\.[tj]sx?$|variant-oos1[\\/]((about-view|about-data|about-navy-band|campus-carousel|campus-gallery|culture-scenes|history-timeline|history-helix)\.[tj]sx?$|abouts[\\/]oos1c[\\/](ui|reveal|tokens\.stylex|data)\.[tj]sx?$))/,
                  priority: 30,
                  minSize: 0,
                },
                {
                  name: "oos1-products",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/]variant-oos1[\\/]((products-view|products-sections|products-data)\.[tj]sx?$|data[\\/](schemas\.ts|(catalog-categories|catalog-groups|solution-areas|solutions)\.json)$)/,
                  priority: 30,
                  minSize: 0,
                },
                {
                  name: "oos1-insights",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/]variant-oos1[\\/](insights-view|insights-data)\.[tj]sx?$/,
                  priority: 30,
                  minSize: 0,
                },
                {
                  name: "oos1-contact",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/]variant-oos1[\\/](contact-view|contact-data)\.[tj]sx?$/,
                  priority: 30,
                  minSize: 0,
                },
                {
                  name: "oos1-news",
                  test: /apps[\\/]web[\\/]src[\\/]components[\\/]prototype[\\/]variant-oos1[\\/](news-view|news-data)\.[tj]sx?$/,
                  priority: 30,
                  minSize: 0,
                },
              ],
            },
          },
        },
      },
    },
  },
  build: {
    modulePreload: false,
  },
  plugins: [
    stylexRs(stylexOptions),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    viteReact(),
    stylexSplit,
    oos1PreactPlugin(stylexOptions, () => stylexSplit.api.clientPlaceholders()),
  ],
});
