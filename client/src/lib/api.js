import {
  resolveApiBaseUrl,
  resolvePreviewApiBaseUrl,
  createApiFetcher,
} from "./apiClient";
import { PREVIEW_MODE } from "./previewMode";

// Load and validate the backend URL from Vite environment.
export const API = PREVIEW_MODE
  ? resolvePreviewApiBaseUrl(
    import.meta.env.VITE_PREVIEW_API_URL,
    import.meta.env.VITE_API_URL
  )
  : resolveApiBaseUrl(import.meta.env.VITE_API_URL);

// Load Supabase only when an authenticated request is actually made.
export const apiFetch = createApiFetcher(
  API,
  async () => {
    const { supabase } = await import("./supabase");
    return supabase.auth.getSession();
  },
  undefined,
  { previewMode: PREVIEW_MODE }
);