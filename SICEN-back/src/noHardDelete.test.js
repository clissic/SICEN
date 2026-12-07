import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const FORBIDDEN = /\.(deleteOne|deleteMany|findOneAndDelete|findByIdAndDelete|findByIdAndRemove)\(/;

const EVIDENCE_FILES = [
  "DAO/models/carFines.model.js",
  "DAO/models/shipFines.model.js",
  "DAO/models/personalFines.model.js",
  "services/carFines.service.js",
  "services/shipFines.service.js",
  "services/personalFines.service.js",
  "services/vesselInspections.service.js",
  "controllers/carFines.controller.js",
  "controllers/shipFines.controller.js",
  "controllers/personalFines.controller.js",
  "controllers/vesselInspections.controller.js",
];

const EVIDENCE_ROUTERS = [
  "routes/carFines.router.js",
  "routes/shipFines.router.js",
  "routes/personalFines.router.js",
  "routes/vesselInspections.router.js",
];

describe("la evidencia no se borra de la base", () => {
  it.each(EVIDENCE_FILES)("%s no usa borrado físico", (file) => {
    const source = fs.readFileSync(path.join(srcDir, file), "utf8");
    expect(source).not.toMatch(FORBIDDEN);
  });

  it.each(EVIDENCE_ROUTERS)("%s no expone rutas DELETE ni GET /delete", (file) => {
    const source = fs.readFileSync(path.join(srcDir, file), "utf8");
    expect(source).not.toMatch(/Router\.delete\(/);
    expect(source).not.toMatch(/"\/delete\//);
  });
});
