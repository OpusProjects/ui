import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Library mode: one ESM bundle plus one stylesheet. React, the icons and
// @opusprojects/ui stay external so the consuming app owns (and deduplicates)
// them.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: "index",
      cssFileName: "console",
    },
    rollupOptions: {
      external: [
        "react",
        "react-dom",
        "react-dom/client",
        "react-router",
        "react/jsx-runtime",
        "lucide-react",
        "@tanstack/react-query",
        "openapi-fetch",
        "@opusprojects/ui",
      ],
    },
  },
});
