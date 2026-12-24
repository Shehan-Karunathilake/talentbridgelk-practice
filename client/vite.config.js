import { fileURLToPath } from "node:url";

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import {
  resolveApiBaseUrl,
} from "./src/lib/apiClient.js";

export default defineConfig(({ mode }) => {
  // Resolve the client environment directory.
  const envDir = fileURLToPath(
    new URL(".", import.meta.url)
  );

  // Load public Vite environment variables.
  const env = loadEnv(mode, envDir, "VITE_");

  // Fail early when API configuration is missing or invalid.
  resolveApiBaseUrl(env.VITE_API_URL);

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
  };
});