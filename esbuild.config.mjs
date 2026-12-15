import esbuild from "esbuild";

// Bundle background and popup as IIFE (no bare imports or ES module resolution issues in MV3)
await Promise.all([
  esbuild.build({
    entryPoints: ["src/background.ts"],
    bundle: true,
    platform: "browser",
    format: "iife",
    outfile: "build/src/background.js",
    minify: false,
    sourcemap: true,
  }),
  esbuild.build({
    entryPoints: ["src/popup/popup.ts"],
    bundle: true,
    platform: "browser",
    format: "iife",
    outfile: "build/src/popup/popup.js",
    minify: false,
    sourcemap: true,
  }),
]);

console.log("✓ background and popup built");
