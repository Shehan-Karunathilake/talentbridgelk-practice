"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// ==================================================
// TalentBridgeLK - Deployment Security Regression Tests
// ==================================================

const ROOT = path.resolve(__dirname, "..");

// --------------------------------------------------
// Helper Functions
// --------------------------------------------------

function read(relativePath) {
    return fs.readFileSync(
        path.join(ROOT, relativePath),
        "utf8"
    ).replace(/\r\n/g, "\n");
}

function config(relativePath) {
    return read(relativePath)
        .split("\n")
        .filter(line => !line.trim().startsWith("#"))
        .join("\n");
}

function requirePattern(content, pattern, message) {
    // Avoid printing configuration or credential values.
    assert.ok(pattern.test(content), message);
}

function git(args) {
    const result = spawnSync("git", args, {
        cwd: ROOT,
        encoding: "utf8",
        windowsHide: true
    });

    assert.ok(
        !result.error,
        "Git must be installed and available"
    );

    return result;
}

function isIgnored(relativePath) {
    const result = git([
        "check-ignore",
        "--no-index",
        "--quiet",
        "--",
        relativePath
    ]);

    assert.ok(
        result.status === 0 || result.status === 1,
        "Git ignore verification could not be completed"
    );

    return result.status === 0;
}

function readTemplate(relativePath) {
    const entries = new Map();

    for (const rawLine of read(relativePath).split("\n")) {
        const line = rawLine.trim();

        if (!line || line.startsWith("#")) {
            continue;
        }

        const match = line.match(
            /^([A-Z_][A-Z0-9_]*)=(.*)$/
        );

        assert.ok(
            match,
            "Invalid environment template entry"
        );

        const [, key, value] = match;

        assert.ok(
            !entries.has(key),
            `Duplicate template variable: ${key}`
        );

        entries.set(key, value.trim());
    }

    return entries;
}

function verifyTemplate(relativePath, expected) {
    const entries = readTemplate(relativePath);

    assert.equal(
        entries.size,
        Object.keys(expected).length,
        "Unexpected number of template variables"
    );

    for (const [key, value] of Object.entries(expected)) {
        assert.ok(
            entries.has(key),
            `Missing template variable: ${key}`
        );

        // A failed assertion must not reveal a secret.
        assert.ok(
            entries.get(key) === value,
            `Unsafe or unexpected template value: ${key}`
        );
    }
}

function verifyDockerIgnore(relativePath) {
    const rules = config(relativePath)
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean);

    assert.equal(
        rules[0],
        "**",
        "Docker build context must use an allowlist"
    );

    const required = [
        "**/.env",
        "**/.env.*",
        "**/.npmrc",
        "**/*.key",
        "**/*.pem",
        "**/*.p12",
        "**/*.pfx",
        "**/*.log",
        "**/node_modules",
        "**/node_modules/**"
    ];

    const lastInclude = rules.reduce(
        (last, rule, index) =>
            rule.startsWith("!") ? index : last,
        -1
    );

    for (const rule of required) {
        assert.ok(
            rules.lastIndexOf(rule) > lastInclude,
            `Missing or incorrectly ordered exclusion: ${rule}`
        );
    }
}

function verifyCopyInstructions(relativePath) {
    const lines = config(relativePath)
        .split("\n")
        .map(line => line.trim());

    for (const line of lines) {
        if (!/^(COPY|ADD)\s/i.test(line)) {
            continue;
        }

        assert.ok(
            !/\s\.\/?\s/.test(line),
            "Unrestricted Docker source copy detected"
        );

        assert.ok(
            !/\.env(?:\s|\.|$)/i.test(line),
            "Environment file must not be copied into image"
        );

        assert.ok(
            !/\bnode_modules\b/i.test(line),
            "Host node_modules must not be copied"
        );
    }
}

function composeService(name) {
    const lines = config("compose.yaml").split("\n");

    const start = lines.findIndex(
        line => line.trimEnd() === `  ${name}:`
    );

    assert.ok(
        start !== -1,
        `Missing Compose service: ${name}`
    );

    const result = [];

    for (let i = start + 1; i < lines.length; i++) {
        const line = lines[i];

        if (
            line.trim() &&
            /^(?:\S| {1,2}\S)/.test(line)
        ) {
            break;
        }

        result.push(line);
    }

    return result.join("\n");
}

// ==================================================
// SECTION A - Git Credential Protection
// ==================================================

test("Private environment files are not tracked by Git", () => {
    const result = git(["ls-files", "-z"]);

    assert.equal(
        result.status,
        0,
        "Unable to inspect tracked Git paths"
    );

    const tracked = result.stdout
        .split("\0")
        .filter(Boolean);

    const privateFiles = tracked.filter(file => {
        const name = path.posix.basename(file);

        return /^\.env(?:\.|$)/.test(name) &&
            name !== ".env.example";
    });

    assert.equal(
        privateFiles.length,
        0,
        "Private environment files are tracked by Git"
    );
});

test("Frontend environment variants are ignored", () => {
    const files = [
        "client/.env",
        "client/.env.local",
        "client/.env.production",
        "client/.env.test",
        "client/.env.production.local"
    ];

    for (const file of files) {
        assert.ok(
            isIgnored(file),
            `Git must ignore ${file}`
        );
    }
});

test("Backend environment variants are ignored", () => {
    const files = [
        "server/.env",
        "server/.env.local",
        "server/.env.production",
        "server/.env.test",
        "server/.env.production.local"
    ];

    for (const file of files) {
        assert.ok(
            isIgnored(file),
            `Git must ignore ${file}`
        );
    }
});

test("Safe environment templates are not ignored", () => {
    assert.equal(
        isIgnored("client/.env.example"),
        false
    );

    assert.equal(
        isIgnored("server/.env.example"),
        false
    );
});

// ==================================================
// SECTION B - Environment Template Security
// ==================================================

test("Frontend template contains only safe public configuration", () => {
    verifyTemplate("client/.env.example", {
        VITE_PREVIEW_MODE: "false",
        VITE_SUPABASE_URL: "",
        VITE_SUPABASE_ANON_KEY: "",
        VITE_API_URL: "http://localhost:5000",
        VITE_PREVIEW_API_URL: ""
    });
});

test("Backend template contains no real credentials", () => {
    verifyTemplate("server/.env.example", {
        PORT: "5000",
        DB_MODE: "cloud",
        PREVIEW_MODE: "false",
        MONGO_URI: "",
        SUPABASE_URL: "",
        SUPABASE_ANON_KEY: "",
        SUPABASE_SECRET_KEY: "",
        CV_ALLOW_LEGACY: "false",
        EMAIL_USER: "",
        EMAIL_PASS: ""
    });
});

// ==================================================
// SECTION C - Docker Build Context Security
// ==================================================

test("Frontend Docker context excludes private files", () => {
    verifyDockerIgnore("client/.dockerignore");
});

test("Backend Docker context excludes private files", () => {
    verifyDockerIgnore("server/.dockerignore");
});

test("Frontend Dockerfile restricts source copying", () => {
    verifyCopyInstructions("client/Dockerfile");
});

test("Backend Dockerfile restricts source copying", () => {
    verifyCopyInstructions("server/Dockerfile");
});

test("Frontend Dockerfile accepts only approved build arguments", () => {
    const content = config("client/Dockerfile");

    const argumentsFound = [
        ...content.matchAll(
            /^\s*ARG\s+([A-Z_][A-Z0-9_]*)/gm
        )
    ].map(match => match[1]).sort();

    assert.deepEqual(argumentsFound, [
        "VITE_API_URL",
        "VITE_SUPABASE_ANON_KEY",
        "VITE_SUPABASE_URL"
    ].sort());

    assert.ok(
        !/^\s*ENV\s+.*(?:MONGO_URI|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|EMAIL_PASS)/mi.test(content),
        "Private credentials must not be embedded"
    );
});

test("Backend uses a non-root user and production dependencies", () => {
    const content = config("server/Dockerfile");

    const users = [
        ...content.matchAll(
            /^\s*USER\s+(\S+)/gmi
        )
    ];

    assert.ok(
        users.length > 0 &&
        users.at(-1)[1] === "node",
        "Backend must run as the node user"
    );

    requirePattern(
        content,
        /npm\s+ci\s+--omit=dev/,
        "Backend must install production dependencies using npm ci"
    );
});

test("Frontend uses multi-stage and unprivileged Nginx builds", () => {
    const content = config("client/Dockerfile");

    requirePattern(
        content,
        /^FROM\s+node:\S+\s+AS\s+build\s*$/mi,
        "Missing frontend build stage"
    );

    requirePattern(
        content,
        /^FROM\s+nginx\/nginx-unprivileged:\S+/mi,
        "Frontend must use unprivileged Nginx"
    );

    requirePattern(
        content,
        /COPY\s+--from=build\s+\/app\/dist\s+\/usr\/share\/nginx\/html/,
        "Missing production asset copy"
    );

    requirePattern(
        content,
        /npm\s+ci\b/,
        "Frontend must use reproducible dependency installation"
    );
});

// ==================================================
// SECTION D - Docker Compose Runtime Security
// ==================================================

test("Backend credentials are mounted at runtime", () => {
    const backend = composeService("backend");
    const compose = config("compose.yaml");

    requirePattern(
        backend,
        /source:\s*backend_config\b/,
        "Missing backend runtime secret reference"
    );

    requirePattern(
        backend,
        /target:\s*["']?\/app\/\.env["']?/,
        "Missing backend credential mount target"
    );

    requirePattern(
        compose,
        /^ {4}file:\s*["']?\.\/server\/\.env["']?\s*$/m,
        "Missing runtime credential file definition"
    );

    assert.ok(
        !/^\s*build:\s*[\s\S]*?(?:MONGO_URI|SUPABASE_SECRET_KEY|EMAIL_PASS)\s*:/m.test(backend),
        "Backend secrets must not be embedded in Compose configuration"
    );
});

test("Backend port is not published to the host", () => {
    const backend = composeService("backend");

    assert.ok(
        !/^ {4}ports\s*:/m.test(backend),
        "Backend must not publish a host port"
    );

    requirePattern(
        backend,
        /^ {4}expose\s*:/m,
        "Backend internal port configuration is missing"
    );
});

test("Frontend is published only on the local loopback interface", () => {
    const frontend = composeService("frontend");

    const ports = [
        ...frontend.matchAll(
            /^ {6}-\s*["']?([^"'\n]+)["']?\s*$/gm
        )
    ];

    assert.ok(
        ports.some(
            match => match[1].trim() === "127.0.0.1:8080:8080"
        ),
        "Frontend must use the expected loopback port mapping"
    );

    const portBlock = frontend.match(
        /^ {4}ports:\s*\n((?: {6}[^\n]*\n?)+)/m
    );

    assert.ok(
        portBlock,
        "Missing frontend ports configuration"
    );

    const mappings = portBlock[1]
        .split("\n")
        .map(line => line.trim())
        .filter(line => line.startsWith("-"))
        .map(line =>
            line.slice(1).trim().replace(/^["']|["']$/g, "")
        );

    assert.deepEqual(
        mappings,
        ["127.0.0.1:8080:8080"]
    );
});

test("Both containers implement security restrictions", () => {
    for (const name of ["frontend", "backend"]) {
        const service = composeService(name);

        requirePattern(
            service,
            /^\s*read_only:\s*true\s*$/m,
            `${name} filesystem must be read-only`
        );

        requirePattern(
            service,
            /cap_drop:\s*\n\s*-\s*ALL\b/,
            `${name} must drop Linux capabilities`
        );

        requirePattern(
            service,
            /no-new-privileges:true/,
            `${name} must prevent privilege escalation`
        );

        requirePattern(
            service,
            /tmpfs:\s*\n\s*-\s*\/tmp\b/,
            `${name} must provide temporary writable storage`
        );
    }
});

test("Container health checks and startup dependency are configured", () => {
    const frontend = composeService("frontend");
    const backend = composeService("backend");

    requirePattern(
        backend,
        /^ {4}healthcheck:/m,
        "Missing backend health check"
    );

    requirePattern(
        frontend,
        /^ {4}healthcheck:/m,
        "Missing frontend health check"
    );

    requirePattern(
        frontend,
        /condition:\s*service_healthy/,
        "Frontend must wait for a healthy backend"
    );

    requirePattern(
        frontend,
        /VITE_API_URL:\s*["']\/["']/,
        "Docker frontend must use the same-origin API"
    );
});

// ==================================================
// SECTION E - Nginx Reverse Proxy Configuration
// ==================================================

test("Nginx forwards API requests and authentication headers", () => {
    const content = config("client/nginx.conf");

    requirePattern(
        content,
        /location\s+\/api\/\s*\{/,
        "Missing API reverse proxy location"
    );

    requirePattern(
        content,
        /proxy_pass\s+http:\/\/backend:5000\s*;/,
        "Incorrect backend proxy destination"
    );

    requirePattern(
        content,
        /proxy_set_header\s+Authorization\s+\$http_authorization\s*;/,
        "Authorization header forwarding is missing"
    );
});

test("Nginx supports health checks and React route refresh", () => {
    const content = config("client/nginx.conf");

    requirePattern(
        content,
        /location\s*=\s*\/healthz\s*\{/,
        "Missing frontend health endpoint"
    );

    requirePattern(
        content,
        /try_files\s+\$uri\s+\$uri\/\s+\/index\.html\s*;/,
        "Missing React SPA route fallback"
    );

    requirePattern(
        content,
        /server_tokens\s+off\s*;/,
        "Nginx server version disclosure must be disabled"
    );

    requirePattern(
        content,
        /add_header\s+X-Content-Type-Options\s+nosniff\s+always\s*;/,
        "Missing MIME type security header"
    );
});