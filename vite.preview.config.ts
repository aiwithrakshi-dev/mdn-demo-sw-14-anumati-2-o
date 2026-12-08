import { defineConfig, mergeConfig } from "vite";
import base from "./vite.config";

export default mergeConfig(
  base,
  defineConfig({
    appType: "mpa",
    server: {
      port: 3175,
      strictPort: true,
      proxy: { "/api": { target: "http://localhost:3000", changeOrigin: false } },
    },
  }),
);
