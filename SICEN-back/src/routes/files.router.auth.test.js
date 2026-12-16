import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEST_BASE = path.join(__dirname, "../../test-uploads-files-router");
const TEST_PROCS = path.join(TEST_BASE, "unitProcedimientos");

vi.mock("../utils/logger.js", () => ({
  logger: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("../middlewares/auth.js", () => ({
  checkLogin: (req, res, next) => {
    if (!String(req.headers.authorization || "").startsWith("Bearer ")) {
      return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
    }
    const role = String(req.headers["x-test-role"] || "user");
    const unit = String(req.headers["x-test-unit"] || "PREMO");
    req.user = {
      _id: "user-1",
      role,
      unit,
      email: "test@example.com",
    };
    next();
  },
}));

vi.mock("../utils/custodyAudit.js", () => ({
  recordCustodyFromReq: vi.fn(async () => null),
  recordCustody: vi.fn(async () => null),
}));

vi.mock("../services/storedFiles.service.js", () => ({
  findStoredFileByPurposeLeaf: vi.fn(async () => null),
  legacyObjectKey: (purpose, leaf) => `${purpose}/${leaf}`,
}));

vi.mock("../services/storage/storage.service.js", () => ({
  isS3Driver: vi.fn(() => false),
  getStorageDriver: vi.fn(() => ({
    name: "local",
    exists: vi.fn(async () => false),
    getAbsolutePath: vi.fn(async () => null),
  })),
  getSignedDownloadUrlForKey: vi.fn(async () => null),
}));

vi.mock("../utils/avatarFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    AVATARS_DIR: p.join(dirname, "../../test-uploads-files-router/avatars"),
  };
});

vi.mock("../utils/carFineProveFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    CAR_FINE_PROVES_DIR: p.join(
      dirname,
      "../../test-uploads-files-router/carFineProves"
    ),
  };
});

vi.mock("../utils/shipFineProveFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    SHIP_FINE_PROVES_DIR: p.join(
      dirname,
      "../../test-uploads-files-router/shipFineProves"
    ),
  };
});

vi.mock("../utils/personalFineProveFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    PERSONAL_FINE_PROVES_DIR: p.join(
      dirname,
      "../../test-uploads-files-router/personalFineProves"
    ),
  };
});

vi.mock("../utils/inspectionPDFFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    INSPECTION_PDFS_DIR: p.join(
      dirname,
      "../../test-uploads-files-router/inspectionsERP"
    ),
  };
});

vi.mock("../utils/unitProcedimientoFiles.js", async () => {
  const p = await import("path");
  const { fileURLToPath } = await import("url");
  const dirname = p.dirname(fileURLToPath(import.meta.url));
  return {
    UNIT_PROCEDIMIENTOS_DIR: p.join(
      dirname,
      "../../test-uploads-files-router/unitProcedimientos"
    ),
    UNIT_PROCEDIMIENTOS_PURPOSE: "unitProcedimientos",
  };
});

vi.mock("../services/unitFiles.service.js", () => ({
  findUnitProcedimientoByLeaf: vi.fn(),
  userMayAccessUnitProcedimiento: vi.fn(),
}));

import { filesRouter } from "./files.router.js";
import {
  findUnitProcedimientoByLeaf,
  userMayAccessUnitProcedimiento,
} from "../services/unitFiles.service.js";

async function withServer(app, run) {
  const server = await new Promise((resolve, reject) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
    s.once("error", reject);
  });
  try {
    const { port } = server.address();
    return await run(port);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

function makeApp() {
  const app = express();
  app.use("/api/files", filesRouter);
  return app;
}

describe("GET /api/files/unitProcedimientos/:filename", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await fs.rm(TEST_BASE, { recursive: true, force: true });
    await fs.mkdir(TEST_PROCS, { recursive: true });
    await fs.writeFile(path.join(TEST_PROCS, "proc-ok.pdf"), "%PDF-1.4 test");
  });

  it("401 sin login", async () => {
    await withServer(makeApp(), async (port) => {
      const res = await fetch(
        `http://127.0.0.1:${port}/api/files/unitProcedimientos/proc-ok.pdf`
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ ok: false });
    });
  });

  it("403 si la unidad del usuario no coincide", async () => {
    findUnitProcedimientoByLeaf.mockResolvedValue({
      leaf: "proc-ok.pdf",
      unitCode: "PREMO",
      objectKey: "unitProcedimientos/proc-ok.pdf",
      webPath: "/uploads/unitProcedimientos/proc-ok.pdf",
    });
    userMayAccessUnitProcedimiento.mockReturnValue(false);

    await withServer(makeApp(), async (port) => {
      const res = await fetch(
        `http://127.0.0.1:${port}/api/files/unitProcedimientos/proc-ok.pdf`,
        {
          headers: {
            Authorization: "Bearer test",
            "x-test-unit": "OTRAU",
          },
        }
      );
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ ok: false });
    });
  });

  it("200 con permiso de unidad", async () => {
    findUnitProcedimientoByLeaf.mockResolvedValue({
      leaf: "proc-ok.pdf",
      unitCode: "PREMO",
      objectKey: "unitProcedimientos/proc-ok.pdf",
      webPath: "/uploads/unitProcedimientos/proc-ok.pdf",
    });
    userMayAccessUnitProcedimiento.mockReturnValue(true);

    await withServer(makeApp(), async (port) => {
      const res = await fetch(
        `http://127.0.0.1:${port}/api/files/unitProcedimientos/proc-ok.pdf`,
        {
          headers: {
            Authorization: "Bearer test",
            "x-test-unit": "PREMO",
          },
        }
      );
      expect(res.status).toBe(200);
      const body = await res.text();
      expect(body).toContain("%PDF");
    });
  });
});
