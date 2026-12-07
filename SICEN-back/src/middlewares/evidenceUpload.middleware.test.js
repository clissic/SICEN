import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("../services/storedFiles.service.js", () => ({
  commitUploadedFilesOrRespond: vi.fn(async () => true),
  commitUploadedFiles: vi.fn(async () => ({ ok: true, records: [] })),
}));

vi.mock("../utils/carFineProveFiles.js", async () => {
  const nodeFs = await import("node:fs");
  const nodeOs = await import("node:os");
  const nodePath = await import("node:path");
  const dir = nodePath.join(nodeOs.tmpdir(), "sicen-test-evidence-car");
  return {
    CAR_FINE_PROVES_DIR: dir,
    ensureCarFineProvesDirSync: () => nodeFs.mkdirSync(dir, { recursive: true }),
  };
});

vi.mock("../utils/inspectionPDFFiles.js", async () => {
  const nodeFs = await import("node:fs");
  const nodeOs = await import("node:os");
  const nodePath = await import("node:path");
  const dir = nodePath.join(nodeOs.tmpdir(), "sicen-test-evidence-pdf");
  return {
    INSPECTION_PDFS_DIR: dir,
    ensureInspectionPdfsDirSync: () => nodeFs.mkdirSync(dir, { recursive: true }),
  };
});

import { uploadCarFineProveSlots, uploadCarFineProves } from "./carFineProvesUpload.middleware.js";
import { uploadInspectionPdf } from "./inspectionPdfUpload.middleware.js";

const CAR_DIR = path.join(os.tmpdir(), "sicen-test-evidence-car");
const PDF_DIR = path.join(os.tmpdir(), "sicen-test-evidence-pdf");

const JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);
const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

function sha256Of(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function makeApp() {
  const app = express();
  const asUser = (req, _res, next) => {
    req.user = { email: "oficial@example.com" };
    next();
  };
  const echoFiles = (req, res) => {
    const files = Array.isArray(req.files)
      ? req.files
      : Object.values(req.files ?? {}).flat();
    res.json({
      files: files.map((f) => ({ filename: f.filename, evidence: f.evidence })),
    });
  };
  app.post("/car", asUser, uploadCarFineProves, echoFiles);
  app.post("/car-slots", asUser, uploadCarFineProveSlots, echoFiles);
  app.post("/inspection", asUser, uploadInspectionPdf, (req, res) =>
    res.json({ filename: req.file?.filename, evidence: req.file?.evidence ?? null })
  );
  return app;
}

async function withServer(run) {
  const server = await new Promise((resolve, reject) => {
    const s = makeApp().listen(0, "127.0.0.1", () => resolve(s));
    s.once("error", reject);
  });
  try {
    return await run(server.address().port);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

function formWith(field, buffer, filename, type) {
  const form = new FormData();
  form.append(field, new Blob([buffer], { type }), filename);
  return form;
}

async function cleanDirs() {
  await fs.rm(CAR_DIR, { recursive: true, force: true });
  await fs.rm(PDF_DIR, { recursive: true, force: true });
}

beforeAll(cleanDirs);
afterEach(cleanDirs);
afterAll(cleanDirs);

describe("subida de pruebas de multas", () => {
  it("calcula SHA-256, tamaño, MIME, autor y fecha UTC de cada foto", async () => {
    await withServer(async (port) => {
      const form = formWith("fine_proves", JPEG_BYTES, "foto.jpg", "image/jpeg");
      const res = await fetch(`http://127.0.0.1:${port}/car`, { method: "POST", body: form });
      expect(res.status).toBe(200);
      const { files } = await res.json();
      expect(files).toHaveLength(1);
      const { evidence, filename } = files[0];
      expect(evidence.sha256).toBe(sha256Of(JPEG_BYTES));
      expect(evidence.sizeBytes).toBe(JPEG_BYTES.length);
      expect(evidence.mimeType).toBe("image/jpeg");
      expect(evidence.uploadedBy).toBe("oficial@example.com");
      expect(new Date(evidence.uploadedAt).toISOString()).toBe(evidence.uploadedAt);
      const stored = await fs.readFile(path.join(CAR_DIR, filename));
      expect(sha256Of(stored)).toBe(evidence.sha256);
    });
  });

  it("también calcula la huella en la edición por slots", async () => {
    await withServer(async (port) => {
      const form = formWith("prove_slot_2", JPEG_BYTES, "foto.jpg", "image/jpeg");
      const res = await fetch(`http://127.0.0.1:${port}/car-slots`, { method: "POST", body: form });
      const { files } = await res.json();
      expect(files[0].evidence.sha256).toBe(sha256Of(JPEG_BYTES));
    });
  });

  it("rechaza un archivo que no es JPEG real y no deja archivos en disco", async () => {
    await withServer(async (port) => {
      const form = formWith("fine_proves", Buffer.from("no soy una foto"), "falsa.jpg", "image/jpeg");
      const res = await fetch(`http://127.0.0.1:${port}/car`, { method: "POST", body: form });
      expect(res.status).toBe(400);
      expect(await fs.readdir(CAR_DIR)).toEqual([]);
    });
  });
});

describe("subida del PDF de inspección", () => {
  it("calcula la huella del PDF", async () => {
    await withServer(async (port) => {
      const form = formWith("inspectionPDF", PDF_BYTES, "acta.pdf", "application/pdf");
      const res = await fetch(`http://127.0.0.1:${port}/inspection`, { method: "POST", body: form });
      const body = await res.json();
      expect(body.evidence.sha256).toBe(sha256Of(PDF_BYTES));
      expect(body.evidence.mimeType).toBe("application/pdf");
      expect(body.evidence.sizeBytes).toBe(PDF_BYTES.length);
      expect(body.evidence.uploadedBy).toBe("oficial@example.com");
    });
  });

  it("sigue aceptando altas sin PDF", async () => {
    await withServer(async (port) => {
      const res = await fetch(`http://127.0.0.1:${port}/inspection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      expect((await res.json()).evidence).toBeNull();
    });
  });
});
