import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  applyProveUpdatesForFine,
  CAR_FINE_PROVES_DIR,
  UPLOADED_CAR_FINE_PROVES_PREFIX,
} from "./carFineProveFiles.js";
import { applyFineProveSlotUpdate } from "./fineProveVersioning.js";
import { collectSupersededEvidence } from "./evidenceHash.js";

const createdNames = [];

beforeEach(() => {
  fs.mkdirSync(CAR_FINE_PROVES_DIR, { recursive: true });
  createdNames.length = 0;
});

afterEach(() => {
  for (const name of createdNames) {
    const abs = path.join(CAR_FINE_PROVES_DIR, name);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
  if (fs.existsSync(CAR_FINE_PROVES_DIR)) {
    for (const name of fs.readdirSync(CAR_FINE_PROVES_DIR)) {
      if (name.includes(".prev-") || name.endsWith(".tmp.jpg")) {
        fs.unlinkSync(path.join(CAR_FINE_PROVES_DIR, name));
      }
    }
  }
});

function track(name) {
  createdNames.push(name);
  return name;
}

describe("collectSupersededEvidence", () => {
  it("marca replace y remove con el hash previo", () => {
    const superseded = collectSupersededEvidence({
      existingProves: [
        `${UPLOADED_CAR_FINE_PROVES_PREFIX}A1.jpg`,
        `${UPLOADED_CAR_FINE_PROVES_PREFIX}A2.jpg`,
      ],
      existingEvidence: [
        {
          url: `${UPLOADED_CAR_FINE_PROVES_PREFIX}A1.jpg`,
          sha256: "a".repeat(64),
          sizeBytes: 10,
          mimeType: "image/jpeg",
          uploadedBy: "a@example.com",
          uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
        },
        {
          url: `${UPLOADED_CAR_FINE_PROVES_PREFIX}A2.jpg`,
          sha256: "b".repeat(64),
          sizeBytes: 11,
          mimeType: "image/jpeg",
          uploadedBy: "a@example.com",
          uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
      slotActions: ["replace", "remove", "keep"],
      supersededBy: "admin@example.com",
    });
    expect(superseded).toHaveLength(2);
    expect(superseded[0].reason).toBe("replace");
    expect(superseded[1].reason).toBe("remove");
    expect(superseded[0].sha256).toBe("a".repeat(64));
    expect(superseded[0].supersededBy).toBe("admin@example.com");
  });
});

describe("applyProveUpdatesForFine versiona en vez de borrar", () => {
  it("conserva el archivo reemplazado con nombre .prev-", () => {
    const oldName = track("1001.jpg");
    const newName = track("temp-new.jpg");
    const oldAbs = path.join(CAR_FINE_PROVES_DIR, oldName);
    const newAbs = path.join(CAR_FINE_PROVES_DIR, newName);
    fs.writeFileSync(oldAbs, "OLD-BYTES");
    fs.writeFileSync(newAbs, "NEW-BYTES");
    track("1001.jpg");

    const result = applyProveUpdatesForFine({
      existingProves: [`${UPLOADED_CAR_FINE_PROVES_PREFIX}${oldName}`],
      slotActions: ["replace", "keep", "keep"],
      slotFiles: [{ filename: newName }, null, null],
      fineNumber: 100,
    });

    expect(result.finalUrls).toEqual([
      `${UPLOADED_CAR_FINE_PROVES_PREFIX}1001.jpg`,
    ]);
    expect(fs.existsSync(path.join(CAR_FINE_PROVES_DIR, "1001.jpg"))).toBe(
      true
    );
    expect(fs.readFileSync(path.join(CAR_FINE_PROVES_DIR, "1001.jpg"), "utf8")).toBe(
      "NEW-BYTES"
    );
    const archived = Object.values(result.archivedUrls);
    expect(archived.length).toBeGreaterThanOrEqual(1);
    const archivedBase = archived[0].slice(UPLOADED_CAR_FINE_PROVES_PREFIX.length);
    expect(archivedBase).toMatch(/\.prev-/);
    expect(fs.existsSync(path.join(CAR_FINE_PROVES_DIR, archivedBase))).toBe(
      true
    );
    expect(
      fs.readFileSync(path.join(CAR_FINE_PROVES_DIR, archivedBase), "utf8")
    ).toBe("OLD-BYTES");
  });
});

describe("applyFineProveSlotUpdate", () => {
  it("acumula fine_proves_previous con URL archivada", () => {
    const oldName = track("2001.jpg");
    const newName = track("temp-slot.jpg");
    fs.writeFileSync(path.join(CAR_FINE_PROVES_DIR, oldName), "OLD");
    fs.writeFileSync(path.join(CAR_FINE_PROVES_DIR, newName), "NEW");
    track("2001.jpg");
    const update = applyFineProveSlotUpdate({
      applyProveUpdatesForFine,
      existingProves: [`${UPLOADED_CAR_FINE_PROVES_PREFIX}${oldName}`],
      existingEvidence: [
        {
          url: `${UPLOADED_CAR_FINE_PROVES_PREFIX}${oldName}`,
          sha256: "c".repeat(64),
          sizeBytes: 3,
          mimeType: "image/jpeg",
          uploadedBy: "u@example.com",
          uploadedAt: new Date("2026-01-02T00:00:00.000Z"),
        },
      ],
      existingPrevious: [],
      slotActions: ["replace", "keep", "keep"],
      slotFiles: [
        {
          filename: newName,
          evidence: {
            sha256: "d".repeat(64),
            sizeBytes: 3,
            mimeType: "image/jpeg",
            uploadedBy: "u@example.com",
            uploadedAt: new Date("2026-01-03T00:00:00.000Z"),
          },
        },
        null,
        null,
      ],
      fineNumber: 200,
      supersededBy: "u@example.com",
    });
    expect(update.custodyAction).toBe("replace");
    expect(update.fine_proves_previous).toHaveLength(1);
    expect(update.fine_proves_previous[0].url).toMatch(/\.prev-/);
    expect(update.fine_proves_previous[0].sha256).toBe("c".repeat(64));
  });
});
