// API origins are public configuration, never credentials.

export function resolveApiBaseUrl(value) {
  const message =
    "VITE_API_URL must be an HTTP(S) origin or / for same-origin API access.";

  if (typeof value !== "string") {
    throw new Error(message);
  }

  const raw = value.trim();

  // Support a same-origin reverse proxy.
  if (raw === "/") {
    return "";
  }

  // Reject credentials, paths, queries,
  // fragments and invalid schemes.
  if (!/^https?:\/\/[^/?#@\\\s]+\/*$/i.test(raw)) {
    throw new Error(message);
  }

  try {
    const url = new URL(raw);

    if (!url.hostname || url.username || url.password) {
      throw new Error(message);
    }

    return url.origin;
  } catch {
    throw new Error(message);
  }
}

export function resolvePreviewApiBaseUrl(previewValue, productionValue) {
  const message =
    "VITE_PREVIEW_API_URL must be a separate HTTPS origin for the preview backend.";
  if (typeof previewValue !== "string" || !previewValue.trim()) {
    throw new Error(message);
  }
  const previewUrl = resolveApiBaseUrl(previewValue);
  const productionUrl = resolveApiBaseUrl(productionValue);

  if (!previewUrl.startsWith("https://") || previewUrl === productionUrl) {
    throw new Error(message);
  }

  return previewUrl;
}

// Build URLs for internal API endpoints only.
export function buildApiUrl(baseUrl, path) {
  if (
    typeof path !== "string" ||
    !/^\/api\/[^\s\\#]+$/.test(path)
  ) {
    throw new Error("Invalid API request path");
  }

  return `${baseUrl}${path}`;
}

// Create a reusable authenticated API request function.
export function createApiFetcher(
  baseUrl,
  getSession,
  request = (...args) => fetch(...args),
  { previewMode = false } = {}
) {
  return async function apiFetch(path, options = {}) {
    const url = buildApiUrl(baseUrl, path);
    const method = (options.method || "GET").toUpperCase();

    if (previewMode) {
      const route = path.split("?")[0];
      if (!["GET", "HEAD"].includes(method) ||
          !(route === "/api/jobs" || /^\/api\/jobs\/[^/]+$/.test(route))) {
        throw new Error("This request is unavailable in restricted preview mode.");
      }
    }

    let session = null;
    if (!previewMode) {
      // Retrieve the authenticated Supabase session only in normal mode.
      const result = await getSession();
      session = result?.data?.session ?? null;
    }

    const headers = new Headers(options.headers);

    // Preserve custom headers such as application/pdf.
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    // Attach the existing authenticated access token.
    if (session) {
      headers.set(
        "Authorization",
        `Bearer ${session.access_token}`
      );
    }

    // Execute the request.
    const response = await request(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => null);

    // Handle unsuccessful API responses.
    if (!response.ok) {
      throw new Error(
        data?.message || "Request failed"
      );
    }

    return data;
  };
}