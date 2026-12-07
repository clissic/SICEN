import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const modelSource = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "custodyAuditLog.mongoose.js"),
  "utf8"
);

describe("custodyAuditLog append-only", () => {
  it("el modelo bloquea updates y deletes en el código fuente", () => {
    expect(modelSource).toMatch(/updateOne/);
    expect(modelSource).toMatch(/deleteOne/);
    expect(modelSource).toMatch(/append-only/);
    expect(modelSource).toMatch(/rejectMutation/);
  });

  it("no hay rutas de edición o borrado de custodia", () => {
    const routesDir = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../../routes"
    );
    const routerPath = path.join(routesDir, "custody.router.js");
    const source = fs.readFileSync(routerPath, "utf8");
    expect(source).not.toMatch(/Router\.(put|patch|delete)\(/i);
    expect(source).not.toMatch(/\.put\(/);
    expect(source).not.toMatch(/\.patch\(/);
    expect(source).not.toMatch(/\.delete\(/);
  });
});
