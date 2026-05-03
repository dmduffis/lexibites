#!/usr/bin/env node
/**
 * Link (if needed) and push all `supabase/migrations` to the hosted project.
 * Requires in root `.env`:
 *   - VITE_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
 *   - SUPABASE_DB_PASSWORD — Dashboard → Settings → Database
 * Run once: `npx supabase login` if link fails with auth errors.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) {
    console.error("Missing .env in project root.");
    process.exit(1);
  }
  const env = {};
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    env[k] = v;
  }
  return env;
}

function projectRefFromUrl(url) {
  try {
    const u = new URL(url.trim());
    const host = u.hostname;
    const m = host.match(/^([^.]+)\.supabase\.co$/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env },
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

const env = loadEnv();
const url =
  env.VITE_SUPABASE_URL ||
  env.NEXT_PUBLIC_SUPABASE_URL ||
  "";
const ref = projectRefFromUrl(url);
const password = env.SUPABASE_DB_PASSWORD || "";

if (!ref) {
  console.error(
    "Set VITE_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) in .env, e.g. https://xxxxx.supabase.co",
  );
  process.exit(1);
}

if (!password) {
  console.error(`
Missing SUPABASE_DB_PASSWORD in .env.

1. Supabase Dashboard → Project Settings → Database.
2. Copy or reset the database password.
3. Add to ${path.join(root, ".env")}:

   SUPABASE_DB_PASSWORD=paste_password_here

4. Run:  node scripts/push-supabase-migrations.mjs
`);
  process.exit(1);
}

console.log(`Project ref: ${ref}`);
console.log("Running: supabase link …");
run("npx", [
  "supabase",
  "link",
  "--project-ref",
  ref,
  "--password",
  password,
  "--yes",
]);

console.log("Running: supabase db push …");
run("npx", [
    "supabase",
    "db",
    "push",
    "--password",
    password,
    "--include-all",
  ]);

console.log("\nDone. Reload http://localhost:3000/dashboard");
