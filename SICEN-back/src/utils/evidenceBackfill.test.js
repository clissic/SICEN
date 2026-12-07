import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import {
  buildFineBackfill,
  buildInspectionBackfill,
  buildRequestDocumentBackfill,
  findEvidenceMismatches,
} from "./evidenceBackfill.js";
import { fingerprintFile } from "./evidenceHash.js";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

let dir;

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-backfill-"));
  await fs.writeFile(path.join(dir, "71.jpg"), "foto-uno");
  await fs.writeFile(path.join(dir, "72.jpg"), "foto-dos");
  await fs.writeFile(path.join(dir, "insp.pdf"), PDF_BYTES);
  await fs.writeFile(path.join(dir, "identity.pdf"), PDF_BYTES);
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe("buildFineBackfill", () => {
  it("hashea pruebas sin registro y marca el origen como backfill", async () => {
    const doc = {
      fine_proves: ["/uploads/carFineProves/71.jpg", "/uploads/carFineProves/72.jpg"],
      fine_proves_evidence: [],
      fine_date: "2026-02-28",
      fine_time: "23:30",
    };
    const result = await buildFineBackfill(doc, dir, NOW);
    expect(result.added).toBe(2);
    expect(result.missing).toEqual([]);
    const [first] = result.set.fine_proves_evidence;
    expect(first).toMatchObject({
      url: "/uploads/carFineProves/71.jpg",
      origin: "backfill",
      uploadedBy: "",
      uploadedAt: NOW,
    });
    expect(first.sha256).toBe((await fingerprintFile(path.join(dir, "71.jpg"))).sha256);
    expect(result.set.fine_datetime_utc.toISOString()).toBe("2026-03-01T02:30:00.000Z");
  });

  it("es idempotente: no repite registros ni pisa la fecha ya guardada", async () => {
    const first = await buildFineBackfill(
      {
        fine_proves: ["/uploads/carFineProves/71.jpg"],
        fine_proves_evidence: [],
        fine_date: "2026-02-28",
        fine_time: "23:30",
      },
      dir,
      NOW
    );
    const second = await buildFineBackfill(
      {
        fine_proves: ["/uploads/carFineProves/71.jpg"],
        fine_proves_evidence: first.set.fine_proves_evidence,
        fine_date: "2026-02-28",
        fine_time: "23:30",
        fine_datetime_utc: first.set.fine_datetime_utc,
      },
      dir,
      NOW
    );
    expect(second.set).toEqual({});
    expect(second.added).toBe(0);
  });

  it("conserva los registros existentes y reporta archivos faltantes", async () => {
    const existing = {
      url: "/uploads/carFineProves/71.jpg",
      sha256: "a".repeat(64),
      sizeBytes: 1,
      mimeType: "image/jpeg",
      uploadedBy: "a@example.com",
      uploadedAt: NOW,
    };
    const result = await buildFineBackfill(
      {
        fine_proves: [
          "/uploads/carFineProves/71.jpg",
          "/uploads/carFineProves/72.jpg",
          "/uploads/carFineProves/ausente.jpg",
        ],
        fine_proves_evidence: [existing],
        fine_datetime_utc: NOW,
      },
      dir,
      NOW
    );
    expect(result.missing).toEqual(["/uploads/carFineProves/ausente.jpg"]);
    expect(result.set.fine_proves_evidence).toHaveLength(2);
    expect(result.set.fine_proves_evidence[0]).toEqual(existing);
  });

  it("no sale del directorio de pruebas con URLs maliciosas", async () => {
    const result = await buildFineBackfill(
      { fine_proves: ["/uploads/carFineProves/../../etc/passwd"], fine_datetime_utc: NOW },
      dir,
      NOW
    );
    expect(result.added).toBe(0);
    expect(result.missing).toHaveLength(1);
  });

  it("deja fine_datetime_utc sin completar si fecha y hora no son válidas", async () => {
    const result = await buildFineBackfill(
      { fine_proves: [], fine_date: "ayer", fine_time: "tarde" },
      dir,
      NOW
    );
    expect(result.set).toEqual({});
  });
});

describe("buildInspectionBackfill", () => {
  it("hashea el PDF de una inspección vieja", async () => {
    const result = await buildInspectionBackfill(
      { inspectionPDF: "/uploads/inspectionsERP/insp.pdf" },
      dir,
      NOW
    );
    expect(result.set.inspectionPDFEvidence).toMatchObject({
      url: "/uploads/inspectionsERP/insp.pdf",
      mimeType: "application/pdf",
      origin: "backfill",
    });
  });

  it("ignora inspecciones sin PDF o ya hasheadas", async () => {
    expect((await buildInspectionBackfill({ inspectionPDF: "" }, dir, NOW)).set).toEqual({});
    expect(
      (
        await buildInspectionBackfill(
          {
            inspectionPDF: "/uploads/inspectionsERP/insp.pdf",
            inspectionPDFEvidence: { sha256: "a".repeat(64) },
          },
          dir,
          NOW
        )
      ).set
    ).toEqual({});
  });
});

describe("buildRequestDocumentBackfill", () => {
  it("completa hash, tamaño, MIME, autor y fecha desde la solicitud", async () => {
    const result = await buildRequestDocumentBackfill(
      {
        requestedBy: "nauta@example.com",
        requestedAt: NOW,
        identityDocument: { storedName: "identity.pdf" },
      },
      "identityDocument",
      dir
    );
    expect(result.set["identityDocument.sha256"]).toMatch(/^[a-f0-9]{64}$/);
    expect(result.set["identityDocument.size"]).toBe(PDF_BYTES.length);
    expect(result.set["identityDocument.mimeType"]).toBe("application/pdf");
    expect(result.set["identityDocument.uploadedBy"]).toBe("nauta@example.com");
    expect(result.set["identityDocument.uploadedAt"]).toBe(NOW);
  });

  it("no hace nada si ya tiene hash o no hay documento", async () => {
    expect(
      (
        await buildRequestDocumentBackfill(
          { identityDocument: { storedName: "identity.pdf", sha256: "a".repeat(64) } },
          "identityDocument",
          dir
        )
      ).set
    ).toEqual({});
    expect(
      (await buildRequestDocumentBackfill({ identityDocument: null }, "identityDocument", dir)).set
    ).toEqual({});
  });
});

describe("findEvidenceMismatches", () => {
  it("reporta archivos alterados y faltantes", async () => {
    const good = await fingerprintFile(path.join(dir, "72.jpg"));
    const problems = await findEvidenceMismatches(
      [
        { url: "/uploads/carFineProves/72.jpg", sha256: good.sha256 },
        { url: "/uploads/carFineProves/71.jpg", sha256: good.sha256 },
        { url: "/uploads/carFineProves/ausente.jpg", sha256: good.sha256 },
      ],
      dir
    );
    expect(problems).toEqual([
      { url: "/uploads/carFineProves/71.jpg", reason: "mismatch" },
      { url: "/uploads/carFineProves/ausente.jpg", reason: "missing" },
    ]);
  });
});
