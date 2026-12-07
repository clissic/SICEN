import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import {
  attachEvidenceOrRespond,
  attachEvidenceToFiles,
  evidenceRecordsAfterSlotUpdate,
  evidenceRecordsForFiles,
  fingerprintFile,
  verifyFileSha256,
} from "./evidenceHash.js";

const ABC_SHA256 =
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const EMPTY_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

let workDir;

async function writeFixture(name, content) {
  const filePath = path.join(workDir, name);
  await fs.writeFile(filePath, content);
  return filePath;
}

beforeAll(async () => {
  workDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-evidence-"));
});

afterAll(async () => {
  await fs.rm(workDir, { recursive: true, force: true });
});

describe("fingerprintFile", () => {
  it("calcula SHA-256 y tamaño con vectores conocidos", async () => {
    const filePath = await writeFixture("abc.txt", "abc");
    expect(await fingerprintFile(filePath)).toEqual({
      sha256: ABC_SHA256,
      sizeBytes: 3,
    });
  });

  it("soporta archivos vacíos", async () => {
    const filePath = await writeFixture("empty.txt", "");
    expect(await fingerprintFile(filePath)).toEqual({
      sha256: EMPTY_SHA256,
      sizeBytes: 0,
    });
  });

  it("falla si el archivo no existe", async () => {
    await expect(
      fingerprintFile(path.join(workDir, "missing.bin"))
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("verifyFileSha256", () => {
  it("acepta el hash correcto sin importar mayúsculas ni espacios", async () => {
    const filePath = await writeFixture("verify-ok.txt", "abc");
    expect(await verifyFileSha256(filePath, ABC_SHA256)).toBe(true);
    expect(await verifyFileSha256(filePath, ` ${ABC_SHA256.toUpperCase()} `)).toBe(
      true
    );
  });

  it("detecta un archivo alterado", async () => {
    const filePath = await writeFixture("verify-tampered.txt", "abc");
    await fs.appendFile(filePath, "x");
    expect(await verifyFileSha256(filePath, ABC_SHA256)).toBe(false);
  });

  it("rechaza hashes con formato inválido", async () => {
    const filePath = await writeFixture("verify-format.txt", "abc");
    expect(await verifyFileSha256(filePath, "abc")).toBe(false);
    expect(await verifyFileSha256(filePath, undefined)).toBe(false);
    expect(await verifyFileSha256(filePath, `${"z".repeat(64)}`)).toBe(false);
  });

  it("devuelve false si el archivo no existe", async () => {
    expect(
      await verifyFileSha256(path.join(workDir, "nope.bin"), ABC_SHA256)
    ).toBe(false);
  });
});

describe("attachEvidenceToFiles", () => {
  it("agrega hash, tamaño, MIME real, autor y fecha UTC al archivo subido", async () => {
    const filePath = await writeFixture("upload.pdf", PDF_BYTES);
    const file = { path: filePath, mimetype: "application/octet-stream" };
    const before = Date.now();
    await attachEvidenceToFiles([file], "oficial@example.com");
    expect(file.evidence.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(file.evidence.sizeBytes).toBe(PDF_BYTES.length);
    expect(file.evidence.mimeType).toBe("application/pdf");
    expect(file.evidence.uploadedBy).toBe("oficial@example.com");
    expect(file.evidence.uploadedAt).toBeInstanceOf(Date);
    expect(file.evidence.uploadedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(await verifyFileSha256(filePath, file.evidence.sha256)).toBe(true);
  });

  it("usa el MIME informado cuando no se puede detectar", async () => {
    const filePath = await writeFixture("plain.txt", "texto plano");
    const file = { path: filePath, mimetype: "text/plain" };
    await attachEvidenceToFiles([file], "");
    expect(file.evidence.mimeType).toBe("text/plain");
    expect(file.evidence.uploadedBy).toBe("");
  });
});

describe("attachEvidenceOrRespond", () => {
  function fakeResponse() {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (body) => {
      res.body = body;
      return res;
    };
    return res;
  }

  it("devuelve true y deja la huella cuando todo sale bien", async () => {
    const filePath = await writeFixture("respond-ok.pdf", PDF_BYTES);
    const file = { path: filePath, mimetype: "application/pdf" };
    const res = fakeResponse();
    expect(await attachEvidenceOrRespond([file], "a@example.com", res)).toBe(true);
    expect(file.evidence.sha256).toBeTruthy();
    expect(res.body).toBeNull();
  });

  it("responde 500 y borra los archivos si no puede calcular la huella", async () => {
    const survivor = await writeFixture("respond-survivor.pdf", PDF_BYTES);
    const files = [
      { path: survivor, mimetype: "application/pdf" },
      { path: path.join(workDir, "ghost.pdf"), mimetype: "application/pdf" },
    ];
    const res = fakeResponse();
    expect(await attachEvidenceOrRespond(files, "a@example.com", res)).toBe(false);
    expect(res.statusCode).toBe(500);
    expect(res.body.ok).toBe(false);
    await expect(fs.access(survivor)).rejects.toThrow();
  });
});

describe("evidenceRecordsForFiles", () => {
  it("empareja cada archivo con su URL final", () => {
    const evidence = {
      sha256: ABC_SHA256,
      sizeBytes: 3,
      mimeType: "image/jpeg",
      uploadedBy: "a@example.com",
      uploadedAt: new Date("2026-01-01T00:00:00Z"),
    };
    const records = evidenceRecordsForFiles(
      [{ evidence }, { evidence: { ...evidence, sha256: EMPTY_SHA256 } }],
      ["/uploads/carFineProves/71.jpg", "/uploads/carFineProves/72.jpg"]
    );
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      url: "/uploads/carFineProves/71.jpg",
      sha256: ABC_SHA256,
    });
    expect(records[1].url).toBe("/uploads/carFineProves/72.jpg");
  });

  it("omite archivos sin huella", () => {
    expect(
      evidenceRecordsForFiles([{}], ["/uploads/carFineProves/71.jpg"])
    ).toEqual([]);
  });
});

describe("evidenceRecordsAfterSlotUpdate", () => {
  const stamp = new Date("2026-01-01T00:00:00Z");
  const record = (url, sha256) => ({
    url,
    sha256,
    sizeBytes: 1,
    mimeType: "image/jpeg",
    uploadedBy: "a@example.com",
    uploadedAt: stamp,
  });
  const existingProves = ["/p/71.jpg", "/p/72.jpg", "/p/73.jpg"];
  const existingEvidence = [
    record("/p/71.jpg", "a".repeat(64)),
    record("/p/72.jpg", "b".repeat(64)),
    record("/p/73.jpg", "c".repeat(64)),
  ];

  it("conserva los hashes de slots sin cambios y re-apunta la URL tras compactar", () => {
    const result = evidenceRecordsAfterSlotUpdate({
      existingProves,
      existingEvidence,
      slotActions: ["remove", "keep", "keep"],
      slotFiles: [null, null, null],
      finalUrls: ["/p/71.jpg", "/p/72.jpg"],
    });
    expect(result.map((r) => [r.url, r.sha256])).toEqual([
      ["/p/71.jpg", "b".repeat(64)],
      ["/p/72.jpg", "c".repeat(64)],
    ]);
  });

  it("usa la huella del archivo nuevo cuando se reemplaza un slot", () => {
    const newEvidence = {
      sha256: "d".repeat(64),
      sizeBytes: 9,
      mimeType: "image/jpeg",
      uploadedBy: "otro@example.com",
      uploadedAt: stamp,
    };
    const result = evidenceRecordsAfterSlotUpdate({
      existingProves,
      existingEvidence,
      slotActions: ["keep", "replace", "keep"],
      slotFiles: [null, { evidence: newEvidence }, null],
      finalUrls: ["/p/71.jpg", "/p/72.jpg", "/p/73.jpg"],
    });
    expect(result[1]).toMatchObject({
      url: "/p/72.jpg",
      sha256: "d".repeat(64),
      uploadedBy: "otro@example.com",
    });
    expect(result[0].sha256).toBe("a".repeat(64));
    expect(result[2].sha256).toBe("c".repeat(64));
  });

  it("no inventa registros para pruebas anteriores a la huella", () => {
    const result = evidenceRecordsAfterSlotUpdate({
      existingProves: ["/p/71.jpg", "/p/72.jpg"],
      existingEvidence: [record("/p/72.jpg", "b".repeat(64))],
      slotActions: ["keep", "keep", "keep"],
      slotFiles: [null, null, null],
      finalUrls: ["/p/71.jpg", "/p/72.jpg"],
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ url: "/p/72.jpg", sha256: "b".repeat(64) });
  });

  it("descarta los hashes si las URLs finales no alinean con los slots", () => {
    const result = evidenceRecordsAfterSlotUpdate({
      existingProves,
      existingEvidence,
      slotActions: ["keep", "keep", "keep"],
      slotFiles: [null, null, null],
      finalUrls: ["/p/71.jpg", "/p/72.jpg"],
    });
    expect(result).toEqual([]);
  });
});
