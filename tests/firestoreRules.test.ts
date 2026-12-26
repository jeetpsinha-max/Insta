import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

// Guards against the database being reopened to the whole internet by accident.
describe("firestore.rules", () => {
  const rules = readFileSync(join(__dirname, "..", "firestore.rules"), "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");

  it("never allows access unconditionally", () => {
    expect(rules).not.toMatch(/allow[^;]*:\s*if\s+true\s*;/);
  });

  it("denies client reads and writes by default", () => {
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  });
});
