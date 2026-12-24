const { test } = require("node:test");
const assert = require("node:assert/strict");

const api = import("../client/src/lib/apiClient.js");

// Test 01
test("Accepts local development API origin", async () => {
  const { resolveApiBaseUrl } = await api;

  assert.equal(
    resolveApiBaseUrl("http://localhost:5000"),
    "http://localhost:5000"
  );
});

// Test 02
test("Accepts HTTPS deployment origin", async () => {
  const { resolveApiBaseUrl } = await api;

  assert.equal(
    resolveApiBaseUrl("https://api.example.invalid"),
    "https://api.example.invalid"
  );
});

// Test 03
test("Normalizes whitespace and trailing slashes", async () => {
  const { resolveApiBaseUrl } = await api;

  assert.equal(
    resolveApiBaseUrl("  https://api.example.invalid///  "),
    "https://api.example.invalid"
  );
});

// Test 04
test("Supports same-origin proxy configuration", async () => {
  const {
    resolveApiBaseUrl,
    buildApiUrl,
  } = await api;

  assert.equal(
    resolveApiBaseUrl("/"),
    ""
  );

  assert.equal(
    buildApiUrl(
      resolveApiBaseUrl("/"),
      "/api/jobs"
    ),
    "/api/jobs"
  );
});

// Test 05
test("Rejects absent or empty API configuration", async () => {
  const { resolveApiBaseUrl } = await api;

  for (const value of [
    undefined,
    "",
    "   ",
  ]) {
    assert.throws(
      () => resolveApiBaseUrl(value),
      /VITE_API_URL/
    );
  }
});

// Test 06
test("Rejects non-HTTP schemes and malformed URLs", async () => {
  const { resolveApiBaseUrl } = await api;

  for (const value of [
    "ftp://example.invalid",
    "javascript:alert(1)",
    "//example.invalid",
    "http://",
    "https://:123",
  ]) {
    assert.throws(
      () => resolveApiBaseUrl(value),
      /VITE_API_URL/
    );
  }
});

// Test 07
test("Rejects credentials embedded in the API URL without exposing them", async () => {
  const { resolveApiBaseUrl } = await api;

  assert.throws(
    () => resolveApiBaseUrl(
      "https://user:DO_NOT_PRINT@api.example.invalid"
    ),

    (error) =>
      /VITE_API_URL/.test(error.message) &&
      !error.message.includes("DO_NOT_PRINT")
  );
});

// Test 08
test("Rejects base paths, queries and fragments", async () => {
  const { resolveApiBaseUrl } = await api;

  for (const value of [
    "https://api.example.invalid/api",
    "https://api.example.invalid?x=1",
    "https://api.example.invalid#section",
  ]) {
    assert.throws(
      () => resolveApiBaseUrl(value),
      /VITE_API_URL/
    );
  }
});

// Test 09
test("Builds API URL with query string", async () => {
  const { buildApiUrl } = await api;

  assert.equal(
    buildApiUrl(
      "https://api.example.invalid",
      "/api/jobs?search=React"
    ),
    "https://api.example.invalid/api/jobs?search=React"
  );
});

// Test 10
test("Rejects external and malformed request paths", async () => {
  const { buildApiUrl } = await api;

  for (const value of [
    "https://evil.example.invalid",
    "//evil.example.invalid/api/jobs",
    "api/jobs",
    "/profile",
    "/api/\\evil",
    "/api/jobs#fragment",
  ]) {
    assert.throws(
      () => buildApiUrl("", value),
      /Invalid API request path/
    );
  }
});

// Test 11
test("Preserves JSON requests and authenticated session header", async () => {
  const { createApiFetcher } = await api;

  const apiFetch = createApiFetcher(
    "http://localhost:5000",

    async () => ({
      data: {
        session: {
          access_token: "DUMMY_TOKEN",
        },
      },
    }),

    async (url, options) => {
      assert.equal(
        url,
        "http://localhost:5000/api/profile/me"
      );

      assert.equal(
        options.headers.get("Authorization"),
        "Bearer DUMMY_TOKEN"
      );

      assert.equal(
        options.headers.get("Content-Type"),
        "application/json"
      );

      assert.equal(
        options.method,
        "PUT"
      );

      assert.equal(
        options.body,
        '{"name":"Test"}'
      );

      return {
        ok: true,
        json: async () => ({
          success: true,
        }),
      };
    }
  );

  assert.deepEqual(
    await apiFetch("/api/profile/me", {
      method: "PUT",
      body: '{"name":"Test"}',
    }),
    {
      success: true,
    }
  );
});

// Test 12
test("Preserves raw PDF upload headers, body and request options", async () => {
  const { createApiFetcher } = await api;

  const pdf = new Uint8Array([
    37, 80, 68, 70,
  ]);

  const signal =
    new AbortController().signal;

  const apiFetch = createApiFetcher(
    "",

    async () => ({
      data: {
        session: {
          access_token: "DUMMY_TOKEN",
        },
      },
    }),

    async (url, options) => {
      assert.equal(
        url,
        "/api/profile/me/cv"
      );

      assert.equal(
        options.headers.get("Content-Type"),
        "application/pdf"
      );

      assert.equal(
        options.headers.get("Authorization"),
        "Bearer DUMMY_TOKEN"
      );

      assert.equal(
        options.body,
        pdf
      );

      assert.equal(
        options.signal,
        signal
      );

      assert.equal(
        options.cache,
        "no-store"
      );

      return {
        ok: true,
        json: async () => ({
          hasCv: true,
        }),
      };
    }
  );

  assert.deepEqual(
    await apiFetch("/api/profile/me/cv", {
      method: "POST",

      headers: {
        "Content-Type": "application/pdf",
      },

      body: pdf,
      signal,
      cache: "no-store",
    }),

    {
      hasCv: true,
    }
  );
});

// Test 13
test("Does not attach a session token for anonymous requests", async () => {
  const { createApiFetcher } = await api;

  const apiFetch = createApiFetcher(
    "",

    async () => ({
      data: {
        session: null,
      },
    }),

    async (_url, options) => {
      assert.equal(
        options.headers.has("Authorization"),
        false
      );

      return {
        ok: true,
        json: async () => [],
      };
    }
  );

  assert.deepEqual(
    await apiFetch("/api/jobs"),
    []
  );
});

// Test 14
test("Retains API error response message", async () => {
  const { createApiFetcher } = await api;

  const apiFetch = createApiFetcher(
    "",

    async () => ({
      data: {
        session: null,
      },
    }),

    async () => ({
      ok: false,

      json: async () => ({
        message: "Please sign in first",
      }),
    })
  );

  await assert.rejects(
    apiFetch("/api/profile/me"),
    /Please sign in first/
  );
});

// Test 15
test("Handles non-JSON API error responses", async () => {
  const { createApiFetcher } = await api;

  const apiFetch = createApiFetcher(
    "",

    async () => ({
      data: {
        session: null,
      },
    }),

    async () => ({
      ok: false,

      json: async () => {
        throw new Error("Invalid JSON");
      },
    })
  );

  await assert.rejects(
    apiFetch("/api/jobs"),
    /Request failed/
  );
});

// Test 16
test("Rejects unsafe request paths before requesting a session or making a network call", async () => {
  const { createApiFetcher } = await api;

  const apiFetch = createApiFetcher(
    "",

    async () => {
      assert.fail("Session must not be read");
    },

    async () => {
      assert.fail("Network request must not happen");
    }
  );

  await assert.rejects(
    apiFetch("//evil.example.invalid"),
    /Invalid API request path/
  );
});