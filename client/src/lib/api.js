import { supabase } from "./supabase";

export const API = "http://localhost:5000";

export async function apiFetch(path, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();

  const headers = { "Content-Type": "application/json", ...options.headers };
  if (session) headers.Authorization = `Bearer ${session.access_token}`;

  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => null);

  if (!response.ok) throw new Error(data?.message || "Request failed");
  return data;
}