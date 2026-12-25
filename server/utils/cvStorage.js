import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

export const CV_LIMIT = 2 * 1024 * 1024;
// Local demos never sign or upload objects in the cloud CV bucket.
export const CV_BUCKET = process.env.DB_MODE === "local" ? "cvs-local" : "cvs";
export const CV_EXPIRY = 60;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const versioned = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;

export function ownedCvPath(value, userId, options = {}) {
  if (!uuid.test(userId || "") || typeof value !== "string") return null;
  const allowLegacy = options.allowLegacy ?? (process.env.CV_ALLOW_LEGACY === "true");
  const projectUrl = options.projectUrl ?? process.env.SUPABASE_URL;
  let path = value;
  if (value.startsWith("https://")) {
    if (!allowLegacy || !projectUrl) return null;
    try {
      const expected = new URL(projectUrl);
      const url = new URL(value);
      if (url.origin !== expected.origin || url.username || url.password || url.hash) return null;
      const prefix = `/storage/v1/object/public/${CV_BUCKET}/`;
      if (!url.pathname.startsWith(prefix)) return null;
      path = url.pathname.slice(prefix.length);
      // Only the historical fixed filename is accepted in a legacy public URL.
      if (path !== `${userId}/cv.pdf`) return null;
    } catch { return null; }
  }
  const parts = path.split("/");
  if (parts.length !== 2 || parts[0] !== userId) return null;
  if (versioned.test(parts[1]) || (allowLegacy && parts[1] === "cv.pdf")) return path;
  return null;
}

export function isPdfBuffer(value) {
  return Buffer.isBuffer(value) && value.length >= 8 && value.length <= CV_LIMIT &&
    value.subarray(0, 5).toString("ascii") === "%PDF-";
}

let storageClient;
async function privateBucket() {
  if (!storageClient) {
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!process.env.SUPABASE_URL || !key || !key.startsWith("sb_secret_")) {
      throw new Error("Server CV storage is not configured");
    }
    storageClient = createClient(process.env.SUPABASE_URL, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  // Fail closed if the bucket is not private, including during deployment.
  const { data, error } = await storageClient.storage.getBucket(CV_BUCKET);
  if (error || data?.public !== false) throw new Error("CV storage unavailable or not private");
  return storageClient.storage.from(CV_BUCKET);
}

export async function uploadCv(userId, bytes) {
  if (!uuid.test(userId || "") || !isPdfBuffer(bytes)) throw new Error("Invalid CV");
  const path = `${userId}/${randomUUID()}.pdf`;
  const bucket = await privateBucket();
  const { error } = await bucket.upload(path, bytes, {
    contentType: "application/pdf", cacheControl: "0", upsert: false,
  });
  if (error) throw new Error("CV upload failed");
  return path;
}

export async function signCv(value, userId) {
  const path = ownedCvPath(value, userId);
  if (!path) throw new Error("Invalid CV reference");
  const bucket = await privateBucket();
  const { data, error } = await bucket.createSignedUrl(path, CV_EXPIRY);
  if (error || !data?.signedUrl) throw new Error("CV unavailable");
  return data.signedUrl;
}
