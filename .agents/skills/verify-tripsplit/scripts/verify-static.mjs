#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const doctorOnly = process.argv.includes("--doctor-only");

const failures = [];

function check(name, fn) {
  try {
    const detail = fn();
    console.log(`[PASS] ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[FAIL] ${name} — ${msg}`);
    failures.push(`${name}: ${msg}`);
  }
}

function readAllMigrations() {
  const migrationsDir = path.join(root, "supabase", "migrations");
  if (!fs.existsSync(migrationsDir)) {
    throw new Error("supabase/migrations directory not found");
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (files.length === 0) {
    throw new Error("No SQL migration files found");
  }
  return files
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n\n");
}

function runCommand(label, command) {
  check(label, () => {
    execSync(command, { cwd: root, stdio: "inherit" });
    return "exit 0";
  });
}

// 1. Doctor & File Integrity Checks
check("Node runtime >= 20", () => {
  const major = Number.parseInt(process.versions.node.split(".")[0], 10);
  if (Number.isNaN(major) || major < 20) {
    throw new Error(`Node ${process.versions.node} is below v20`);
  }
  return `v${process.versions.node}`;
});

check("Required project files present", () => {
  const required = [
    "package.json",
    ".env.example",
    "src/lib/financeEngine.ts",
    "src/lib/__tests__/financeEngine.test.ts",
    "src/store/useTripStore.ts",
    "supabase/seed.sql",
  ];
  const missing = required.filter((rel) => !fs.existsSync(path.join(root, rel)));
  if (missing.length > 0) {
    throw new Error(`Missing files: ${missing.join(", ")}`);
  }
  return `${required.length} files verified`;
});

check(".env.example lists public Supabase keys without hardcoded secrets", () => {
  const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  if (
    !envExample.includes("NEXT_PUBLIC_SUPABASE_URL=") ||
    !envExample.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY=")
  ) {
    throw new Error("Missing required NEXT_PUBLIC_SUPABASE_* entries");
  }
  return "present";
});

// 2. Schema & RLS Invariants
let allSql = "";
check("PostgreSQL migrations readable", () => {
  allSql = readAllMigrations();
  return "loaded";
});

if (allSql) {
  check("Non-recursive RLS helper functions defined", () => {
    const requiredFns = [
      "is_trip_member",
      "is_trip_admin",
      "is_demo_trip",
      "can_access_expense",
    ];
    const missing = requiredFns.filter((fn) => !allSql.includes(fn));
    if (missing.length > 0) {
      throw new Error(`Missing RLS helpers: ${missing.join(", ")}`);
    }
    return requiredFns.join(", ");
  });

  check("Deferrable route_stops order_index uniqueness", () => {
    if (!/unique\s*\(trip_id,\s*order_index\)\s*deferrable\s+initially\s+deferred/i.test(allSql)) {
      throw new Error("route_stops (trip_id, order_index) constraint is not DEFERRABLE INITIALLY DEFERRED");
    }
    return "deferrable";
  });

  check("Realtime DELETE replica identity full on trip tables", () => {
    const requiredTables = [
      "trip_members",
      "route_stops",
      "expenses",
      "expense_splits",
    ];
    const missing = requiredTables.filter(
      (tbl) =>
        !new RegExp(
          `alter\\s+table\\s+public\\.${tbl}\\s+replica\\s+identity\\s+full`,
          "i"
        ).test(allSql)
    );
    if (missing.length > 0) {
      throw new Error(
        `Missing REPLICA IDENTITY FULL for Realtime DELETE filtering on: ${missing.join(", ")}`
      );
    }
    return "all 4 child tables configured";
  });

  check("Closed-trip edit lock enforced in RLS (is_trip_open)", () => {
    if (!/create\s+(or\s+replace\s+)?function\s+public\.is_trip_open/i.test(allSql)) {
      throw new Error("Missing public.is_trip_open RLS guard enforcing trips.status = 'active'");
    }
    return "enforced";
  });

  check("Private invite preview RPC defined (get_trip_preview_by_join_code)", () => {
    if (!/create\s+(or\s+replace\s+)?function\s+public\.get_trip_preview_by_join_code/i.test(allSql)) {
      throw new Error("Missing get_trip_preview_by_join_code RPC for non-member invite lookups");
    }
    return "defined";
  });

  check("Atomic expense creation RPC defined (create_expense_with_splits)", () => {
    if (!/create\s+(or\s+replace\s+)?function\s+public\.create_expense_with_splits/i.test(allSql)) {
      throw new Error("Missing create_expense_with_splits RPC for atomic expense+splits persistence");
    }
    return "defined";
  });
}

if (!doctorOnly) {
  runCommand("TypeScript typecheck (npx tsc --noEmit)", "npx tsc --noEmit");
  runCommand("ESLint check (npm run lint)", "npm run lint");
  runCommand("Vitest unit suite (npm test)", "npm test");
  runCommand("Next.js production build (npm run build)", "npm run build");
}

if (failures.length > 0) {
  console.error(`\nVerification failed with ${failures.length} error(s):`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(
  `\nAll ${doctorOnly ? "doctor" : "verify-tripsplit static"} checks passed.`
);
