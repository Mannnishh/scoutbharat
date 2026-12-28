import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const required = [
  "README.md", "AGENTS.md", "docs/architecture.svg", "docs/CODEX_EVIDENCE_PACK.md",
  ...["1_UNDERSTAND", "2_PLAN", "4_TEST_MATRIX", "5_REVIEW", "6_DOCUMENT", "7_SHIP", "8_AUTOMATE"]
    .map(stage => "docs/STAGE_" + stage + ".md"),
];
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const errors = [];
const isFile = path => statSync(path, { throwIfNoEntry: false })?.isFile();
for (const path of required) {
  if (!isFile(path) || !readFileSync(path, "utf8").trim()) errors.push("Missing or empty: " + path);
}

const markdown = ["README.md", ...readdirSync("docs").filter(name => name.endsWith(".md")).map(name => "docs/" + name)];
let links = 0;
for (const path of markdown.filter(isFile)) {
  const text = readFileSync(path, "utf8").replace(/^ *~~~[\s\S]*?^ *~~~/gm, "").replace(/^ *\x60{3}[\s\S]*?^ *\x60{3}/gm, "");
  for (const [, url] of text.matchAll(/\]\(\s*<?([^>\s)]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
    if (/^(?:https?:\/\/|#)/i.test(url)) continue;
    let target;
    try {
      target = relative(".", resolve(dirname(path), decodeURIComponent(url.split(/[?#]/)[0]))).replaceAll("\\", "/");
    } catch {
      errors.push(path + ": invalid link encoding");
      continue;
    }
    if (target.startsWith("test-results/")) continue;
    links++;
    const directory = url.endsWith("/") && statSync(target, { throwIfNoEntry: false })?.isDirectory();
    if (target.startsWith("../") || (!directory && !isFile(target))) errors.push(path + ": missing link target " + target);
  }
}

const patterns = [
  ["LibSQL credentials", /libsql:\/\/[^\s"'<>]*(?:@|[?&](?:auth_?token|token|password)=)/i],
  ["private key", /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
  ["secret assignment", /\b(?:[A-Z_]+_)?(?:AUTH_TOKEN|SECRET|API_KEY|PASSWORD|VERCEL_TOKEN)\s*[:=]\s*["'][^"'\r\n]{12,}["']/i],
  ["environment value", /^\s*(?:DATABASE_AUTH_TOKEN|BETTER_AUTH_SECRET|TURSO_AUTH_TOKEN|VERCEL_TOKEN|[A-Z_]+_API_KEY)\s*=\s*[^\s"'$][^\s]*$/m],
  ["personal data", /\b(?:phone|mobile|dob|dateOfBirth)\s*[:=]\s*["'](?:\+?\d[\d -]{9,}|\d{4}-\d{2}-\d{2})["']/i],
];
for (const path of tracked) {
  if (/(?:^|\/)\.env(?:\.|$)/.test(path) && !path.endsWith(".env.example")) {
    errors.push(path + ": tracked environment file");
  }
}

const files = tracked.filter(path => /^(?:src|public|scripts|docs|\.github)\//.test(path));
for (const path of files) {
  if (!isFile(path)) continue;
  const data = readFileSync(path);
  if (data.includes(0)) continue;
  const text = data.toString("utf8");
  for (const [label, pattern] of patterns) {
    if (pattern.test(text)) errors.push(path + ": possible " + label);
  }
}

const proxy = isFile("src/proxy.ts") ? readFileSync("src/proxy.ts", "utf8").replace(/^\s*\/\/.*$/gm, "") : "";
const policy = proxy.match(/const policy = \[([\s\S]*?)\]\.join/)?.[1] ?? "";
for (const directive of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'"]) {
  if (!policy.includes('"' + directive + '"')) errors.push("src/proxy.ts: missing " + directive);
}
if (!proxy.includes("const path = request.nextUrl.pathname;") ||
    !proxy.includes('const camera = path === "/capture" ? "self" : "";') ||
    !/response\.headers\.set\("Permissions-Policy", \x60camera=\(\$\{camera\}\), microphone=\(\), geolocation=\(\)\x60\);/.test(proxy) ||
    !proxy.includes('response.headers.set("Content-Security-Policy", policy);')) {
  errors.push("src/proxy.ts: check CSP and capture-only camera policy");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Evidence OK: " + required.length + " required documents, " + links + " relative links, " +
    files.length + " tracked files screened, CSP and capture-only camera policy verified.");
}
