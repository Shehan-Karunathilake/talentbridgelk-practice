export function resolvePreviewMode(value, vercelEnv) {
  let previewMode = false;
  if (value === "true") previewMode = true;
  else if (value !== undefined && value !== "false") {
    throw new Error("VITE_PREVIEW_MODE must be true or false.");
  }

  if (vercelEnv === "preview" && !previewMode) {
    throw new Error("Vercel Preview requires VITE_PREVIEW_MODE=true.");
  }
  if (vercelEnv === "production" && previewMode) {
    throw new Error("VITE_PREVIEW_MODE must be false in Vercel Production.");
  }

  return previewMode;
}

const viteEnv = import.meta.env || {};
export const PREVIEW_MODE = resolvePreviewMode(viteEnv.VITE_PREVIEW_MODE);
