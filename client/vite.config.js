import { fileURLToPath } from "node:url";
import process from "node:process";

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import {
  resolveApiBaseUrl,
  resolvePreviewApiBaseUrl,
} from "./src/lib/apiClient.js";
import { resolvePreviewMode } from "./src/lib/previewMode.js";

export default defineConfig(({ mode }) => {
  // Resolve the client environment directory.
  const envDir = fileURLToPath(
    new URL(".", import.meta.url)
  );

  // Load public Vite environment variables.
  const env = loadEnv(mode, envDir, "VITE_");

  const previewMode = resolvePreviewMode(
    env.VITE_PREVIEW_MODE,
    process.env.VERCEL_ENV
  );

  if (previewMode) {
    resolvePreviewApiBaseUrl(env.VITE_PREVIEW_API_URL, env.VITE_API_URL);
  } else {
    resolveApiBaseUrl(env.VITE_API_URL);
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
  };
});