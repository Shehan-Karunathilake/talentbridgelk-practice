"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const previewMode = import("../client/src/lib/previewMode.js");
const apiClient = import("../client/src/lib/apiClient.js");
const previewAuth = import("../client/src/context/previewAuthValue.js");

test("Frontend preview flag defaults safely and validates deployment modes strictly", async () => {
  const { resolvePreviewMode } = await previewMode;
  assert.equal(resolvePreviewMode(undefined), false);
  assert.equal(resolvePreviewMode("false"), false);
  assert.equal(resolvePreviewMode("true"), true);
  assert.throws(() => resolvePreviewMode("yes"), /VITE_PREVIEW_MODE/);
  assert.throws(() => resolvePreviewMode(undefined, "preview"), /Vercel Preview/);
  assert.throws(() => resolvePreviewMode("true", "production"), /Vercel Production/);
});

test("Preview API origin is HTTPS and cannot equal the normal backend", async () => {
  const { resolvePreviewApiBaseUrl } = await apiClient;
  assert.equal(
    resolvePreviewApiBaseUrl(
      "https://preview-api.example.invalid/",
      "https://api.example.invalid"
    ),
    "https://preview-api.example.invalid"
  );
  for (const url of [
    undefined,
    "/",
    "http://preview-api.example.invalid",
    "https://api.example.invalid",
  ]) {
    assert.throws(
      () => resolvePreviewApiBaseUrl(url, "https://api.example.invalid"),
      /VITE_PREVIEW_API_URL/
    );
  }
});

test("Preview API calls skip sessions, omit auth headers, and block non-public requests", async () => {
  const { createApiFetcher } = await apiClient;
  let requests = 0;
  const apiFetch = createApiFetcher(
    "https://preview-api.example.invalid",
    async () => assert.fail("Preview must not request an auth session"),
    async (url, options) => {
      requests += 1;
      assert.equal(url, "https://preview-api.example.invalid/api/jobs?page=1");
      assert.equal(options.headers.has("Authorization"), false);
      return { ok: true, json: async () => ({ jobs: [] }) };
    },
    { previewMode: true }
  );

  assert.deepEqual(await apiFetch("/api/jobs?page=1"), { jobs: [] });
  for (const [route, method] of [
    ["/api/profile/me", "GET"],
    ["/api/jobs", "POST"],
    ["/api/jobs/0123456789abcdef01234567", "DELETE"],
  ]) {
    await assert.rejects(apiFetch(route, { method }), /restricted preview mode/);
  }
  assert.equal(requests, 1);
});

test("Preview auth context remains signed out and preview source avoids eager Supabase imports", async () => {
  const { previewAuthValue } = await previewAuth;
  assert.equal(previewAuthValue.session, null);
  assert.equal(previewAuthValue.user, null);
  assert.equal(previewAuthValue.role, null);
  assert.equal(previewAuthValue.profileStatus, "signed-out");
  assert.equal(await previewAuthValue.signOut(), false);

  const root = path.resolve(__dirname, "..");
  const authSource = fs.readFileSync(
    path.join(root, "client/src/context/AuthContext.jsx"),
    "utf8"
  );
  const apiSource = fs.readFileSync(
    path.join(root, "client/src/lib/api.js"),
    "utf8"
  );
  const appSource = fs.readFileSync(
    path.join(root, "client/src/App.jsx"),
    "utf8"
  );
  const protectedRouteSource = fs.readFileSync(
    path.join(root, "client/src/components/ProtectedRoute.jsx"),
    "utf8"
  );
  assert.doesNotMatch(authSource, /^import .*supabase/m);
  assert.doesNotMatch(apiSource, /^import .*supabase/m);
  assert.match(authSource, /PREVIEW_MODE[\s\S]*previewAuthValue/);
  for (const route of ["/", "/jobs", "/jobs/:id", "/about", "/faq", "/paths"]) {
    assert.ok(appSource.includes(`path="${route}"`), `Public route ${route} must remain available`);
  }
  assert.match(appSource, /path="\/login" element=\{PREVIEW_MODE \? <PreviewNotice \/>/);
  assert.match(protectedRouteSource, /if \(PREVIEW_MODE\) return <PreviewNotice \/>/);
});
