// Lightweight staged-file credential review. Never print matched values.
// Run after staging intended changes. This does not scan Git history.
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const git = (args) => execFileSync("git", args, { maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
try {
  const files = [...new Set(git(["ls-files", "-z"]).toString().split("\0").filter(Boolean))];
  const findings = [];
  const skipped = [];
  const rules = [
    ["private key", /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
    ["Supabase secret key", /\bsb_secret_[A-Za-z0-9_-]{24,}\b/],
    ["database URI with possible credentials", /mongodb(?:\+srv)?:\/\/[^\s:@/<>"{}$]+:[^\s@/<>"{}$]+@/i],
    ["possible GitHub credential", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b/],
    ["possible AWS access key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ];
  for (const file of files) {
    const name = path.posix.basename(file);
    if (/^\.env(?:\.|$)/i.test(name) && !/\.(?:example|sample|template)$/i.test(name)) {
      findings.push([file, "tracked environment file"]);
    }
    let content;
    try {
      const size = Number(git(["cat-file", "-s", ":" + file]).toString().trim());
      if (!Number.isFinite(size) || size > 2 * 1024 * 1024) {
        skipped.push(file);
        continue;
      }
      content = git(["show", ":" + file]);
    } catch {
      skipped.push(file);
      continue;
    }
    if (content.includes(0)) continue;
    const source = content.toString("utf8");
    for (const [label, pattern] of rules) {
      if (pattern.test(source)) findings.push([file, label]);
    }
  }
  for (const [file, label] of findings) console.log("REVIEW:", JSON.stringify(file), "-", label);
  for (const file of skipped) console.log("NOT SCANNED:", JSON.stringify(file));
  console.log(`Checked staged index: ${files.length} paths; ${findings.length} potential findings; ${skipped.length} skipped.`);
  console.log("Heuristic scan only. Test fixtures can match; Git history and dependency advisories are not covered.");
  if (findings.length || skipped.length) process.exitCode = 1;
} catch {
  console.error("Unable to inspect Git index.");
  process.exitCode = 1;
}
