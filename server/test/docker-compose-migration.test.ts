import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("Docker Compose migration ownership", () => {
  it("keeps MySQL initdb free of migration mounts so schema_migrations remains authoritative", () => {
    const compose = read("docker-compose.yml");

    expect(compose).toContain("migrate:");
    expect(compose).toContain('command: ["npm", "run", "migrate"]');
    expect(compose).toContain("service_completed_successfully");
    expect(compose).not.toContain("/docker-entrypoint-initdb.d");
    expect(compose).not.toMatch(/\.\/migrations\/mysql\/.*:/);
  });

  it("lists every SQL migration in the migrate script required order", () => {
    const script = read("scripts/migrate-mysql.mjs");
    const migrations = fs
      .readdirSync(path.join(root, "migrations/mysql"))
      .filter((name) => name.endsWith(".sql"))
      .sort();

    for (const migration of migrations) {
      expect(script).toContain(`'${migration}'`);
    }
  });
});
