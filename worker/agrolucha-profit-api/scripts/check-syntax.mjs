import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const roots = ["src", "test", "scripts"];
const files = roots.flatMap(walk).filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));

for (const file of files) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}

const migration = readFileSync("migrations/0001_integration_records.sql", "utf8");
const fixtures = readFileSync("fixtures/001_synthetic_records.sql", "utf8");
execFileSync("sqlite3", [":memory:"], { input: `${migration}\n${fixtures}\nPRAGMA integrity_check;`, stdio: ["pipe", "inherit", "inherit"] });

function walk(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
