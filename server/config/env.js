import mongoose from "mongoose";
import { isAtlasClient, isLocalUri } from "./databaseMode.js";

function isMongoUri(value) {
  if (
    !/^mongodb(?:\+srv)?:\/\//.test(value) ||
    /\s/.test(value)
  ) {
    return false;
  }

  try {
    // Parse the URI without connecting to MongoDB.
    new mongoose.mongo.MongoClient(value);
    return true;
  } catch {
    return false;
  }
}

function isSupabaseUrl(value) {
  if (/\s/.test(value)) return false;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/"
    );
  } catch {
    return false;
  }
}

function isPublicKey(value) {
  // Modern Supabase publishable key
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) {
    return true;
  }

  // Legacy JWT keys must have the anon role.
  const parts = value.split(".");

  if (
    parts.length !== 3 ||
    parts.some(
      (part) => !/^[A-Za-z0-9_-]+$/.test(part)
    )
  ) {
    return false;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    );

    return payload?.role === "anon";
  } catch {
    return false;
  }
}

export function validateEnvironment(env = process.env) {
  const errors = [];

  function required(name, validate, message) {
    const value = env[name];

    if (typeof value !== "string" || value.trim() === "") {
      errors.push(`${name} is required`);
    } else if (!validate(value)) {
      errors.push(`${name}: ${message}`);
    }
  }

  // MongoDB configuration
  required(
    "MONGO_URI",
    isMongoUri,
    "invalid MongoDB connection string"
  );

  // Direct legacy callers of the validator retain URI syntax validation.
  // The actual server and Compose always select an environment before startup.
  const mode = env.DB_MODE;
  if (mode !== undefined && !["cloud", "local"].includes(mode)) {
    errors.push("DB_MODE must be cloud or local");
  } else if (mode === "local") {
    if (!isLocalUri(env.MONGO_URI)) errors.push("MONGO_URI must be the generated Docker-local URI");
    if ((env.CV_ALLOW_LEGACY || "false") !== "false") errors.push("Local mode must disable legacy CV access");
    if (env.EMAIL_USER || env.EMAIL_PASS) errors.push("Local mode must disable email notifications");
  } else if (mode === "cloud" && isMongoUri(env.MONGO_URI || "")) {
    if (!isAtlasClient(new mongoose.mongo.MongoClient(env.MONGO_URI))) {
      errors.push("MONGO_URI must target MongoDB Atlas in cloud mode");
    }
  }

  // Supabase project configuration
  required(
    "SUPABASE_URL",
    isSupabaseUrl,
    "must be a valid HTTPS project URL"
  );

  required(
    "SUPABASE_ANON_KEY",
    isPublicKey,
    "must be a publishable or legacy anon key"
  );

  required(
    "SUPABASE_SECRET_KEY",
    (value) => /^sb_secret_[A-Za-z0-9_-]+$/.test(value),
    "must be a server-only Supabase secret key"
  );

  // Server port validation
  const portValue = env.PORT || "5000";
  const port = Number(portValue);

  if (
    !/^\d+$/.test(portValue) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    errors.push("PORT must be an integer from 1 to 65535");
  }

  // Legacy CV configuration
  const legacy = env.CV_ALLOW_LEGACY || "false";

  if (!["true", "false"].includes(legacy)) {
    errors.push("CV_ALLOW_LEGACY must be true or false");
  }

  // Optional email notification configuration
  const emailUser = env.EMAIL_USER || "";
  const emailPass = env.EMAIL_PASS || "";

  if (Boolean(emailUser) !== Boolean(emailPass)) {
    errors.push(
      "EMAIL_USER and EMAIL_PASS must be configured together"
    );
  }

  if (
    emailUser &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailUser)
  ) {
    errors.push("EMAIL_USER must be a valid email address");
  }

  if (
    emailPass &&
    !/^[A-Za-z0-9]{16}$/.test(emailPass)
  ) {
    errors.push(
      "EMAIL_PASS must be a 16-character Gmail App Password without spaces"
    );
  }

  // Fail without revealing credential values.
  if (errors.length) {
    throw new Error(
      "Invalid environment configuration:\n- " +
        errors.join("\n- ")
    );
  }

  return Object.freeze({ port });
}