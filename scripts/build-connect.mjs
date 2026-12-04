import { build } from "vite";
import path from "node:path";

await build({
  configFile: false,
  publicDir: false,
  logLevel: "warn",
  build: {
    emptyOutDir: false,
    outDir: path.resolve("public/connect"),
    lib: {
      entry: path.resolve("src/connect/connectCore.ts"),
      name: "NekoConnectCore",
      formats: ["iife"],
      fileName: () => "connect.js",
    },
    minify: "esbuild",
  },
});

console.log("Built public/connect/connect.js cleanly via Vite.");
