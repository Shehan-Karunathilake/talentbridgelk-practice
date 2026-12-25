import { supabase } from "./supabase";

import {
  resolveApiBaseUrl,
  createApiFetcher,
} from "./apiClient";

// Load and validate the backend URL from Vite environment.
export const API = resolveApiBaseUrl(
  import.meta.env.VITE_API_URL
);

// Initialize the authenticated API client.
export const apiFetch = createApiFetcher(
  API,
  () => supabase.auth.getSession()
);