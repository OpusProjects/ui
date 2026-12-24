import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { service } from "./service/service.ts";

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react(), service()],
  resolve: {
    // In development the packages' source stands in for them, so a change
    // there shows at once. A build takes what the packages export instead,
    // as an app that installs them does.
    alias:
      command === "serve" && !isPreview
        ? [
            {
              // The source imports its own styles.
              find: /^@opusprojects\/(ui|console)\/style\.css$/,
              replacement: source("./src/no-style.css"),
            },
            {
              find: /^@opusprojects\/(ui|console)$/,
              replacement: source("../packages/$1/src/index.ts"),
            },
          ]
        : [],
  },
}));
