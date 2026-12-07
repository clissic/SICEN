import { describe, expect, it, vi } from "vitest";
import { CarFinesMongoose } from "./carFines.mongoose.js";
import { PersonalFinesMongoose } from "./personalFines.mongoose.js";
import { ShipFinesMongoose } from "./shipFines.mongoose.js";
import { VesselInspectionMongoose } from "./vesselInspections.mongoose.js";

const VALID_EVIDENCE = {
  url: "/uploads/carFineProves/71.jpg",
  sha256: "a".repeat(64),
  sizeBytes: 10,
  mimeType: "image/jpeg",
  uploadedBy: "oficial@example.com",
  uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const CAR_FINE = {
  fine_number: 1,
  fine_date: "2026-02-28",
  fine_time: "23:30",
  fine_article: "12",
  fine_amount: 100,
  fine_author: "oficial@example.com",
  car_brand: "X",
  car_model: "Y",
  car_reg_number: "ABC1234",
};

const SHIP_FINE = {
  ...CAR_FINE,
  omi: 9876543,
  ship_reg_number: "REG1",
};

const PERSONAL_FINE = {
  fine_number: 1,
  fine_date: "2026-02-28",
  fine_time: "23:30",
  fine_article: "12",
  fine_amount: 100,
  fine_author: "oficial@example.com",
  person_ci: "1234567",
  person_first_name: "A",
  person_last_name: "B",
  person_nationality: "UY",
  person_birth_date: "1990-01-01",
  person_sex: "M",
};

const FINE_MODELS = [
  ["carFines", CarFinesMongoose, CAR_FINE],
  ["shipFines", ShipFinesMongoose, SHIP_FINE],
  ["personalFines", PersonalFinesMongoose, PERSONAL_FINE],
];

describe.each(FINE_MODELS)("esquema %s", (_name, Model, base) => {
  it("nace sin anular y sin registros de evidencia", () => {
    const doc = new Model(base);
    expect(doc.voidedAt).toBeNull();
    expect(doc.voidedBy).toBe("");
    expect(doc.voidReason).toBe("");
    expect(doc.fine_proves_evidence).toHaveLength(0);
  });

  it("guarda además un Date en UTC a partir de fecha y hora locales", async () => {
    const doc = new Model(base);
    await doc.validate();
    expect(doc.fine_datetime_utc.toISOString()).toBe("2026-03-01T02:30:00.000Z");
    expect(doc.fine_date).toBe("2026-02-28");
    expect(doc.fine_time).toBe("23:30");
  });

  it("deja fine_datetime_utc en null si la fecha no se puede interpretar", async () => {
    const doc = new Model({ ...base, fine_date: "ayer" });
    await doc.validate();
    expect(doc.fine_datetime_utc).toBeNull();
  });

  it("acepta evidencia válida y rechaza hashes que no son SHA-256", async () => {
    const valid = new Model({ ...base, fine_proves_evidence: [VALID_EVIDENCE] });
    await expect(valid.validate()).resolves.toBeUndefined();
    const invalid = new Model({
      ...base,
      fine_proves_evidence: [{ ...VALID_EVIDENCE, sha256: "md5-no-sirve" }],
    });
    await expect(invalid.validate()).rejects.toThrow();
  });
});

describe.each(FINE_MODELS)("hook de actualización de %s", (_name, Model) => {
  function runUpdateHook(update, current) {
    const [{ fn: hook }] = Model.schema.s.hooks._pres.get("findOneAndUpdate");
    const query = {
      getUpdate: () => update,
      getQuery: () => ({ fine_number: 1 }),
      model: {
        findOne: () => ({
          select: () => ({ lean: () => Promise.resolve(current) }),
        }),
      },
      set: vi.fn(),
    };
    return hook.call(query).then(() => query.set);
  }

  it("recalcula fine_datetime_utc combinando con la hora ya guardada", async () => {
    const set = await runUpdateHook(
      { fine_date: "2026-05-05" },
      { fine_date: "2026-01-01", fine_time: "10:00" }
    );
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0].fine_datetime_utc.toISOString()).toBe(
      "2026-05-05T13:00:00.000Z"
    );
  });

  it("no toca fine_datetime_utc si no cambia fecha ni hora", async () => {
    const set = await runUpdateHook({ fine_amount: 5 }, null);
    expect(set).not.toHaveBeenCalled();
  });
});

describe("esquema vesselInspections", () => {
  const base = { vesselId: "507f191e810c19729de860ea" };

  it("nace sin anular y sin evidencia de PDF", () => {
    const doc = new VesselInspectionMongoose(base);
    expect(doc.voidedAt).toBeNull();
    expect(doc.inspectionPDFEvidence).toBeUndefined();
  });

  it("valida la evidencia del PDF", async () => {
    const valid = new VesselInspectionMongoose({
      ...base,
      inspectionPDFEvidence: { ...VALID_EVIDENCE, mimeType: "application/pdf" },
    });
    await expect(valid.validate()).resolves.toBeUndefined();
    const invalid = new VesselInspectionMongoose({
      ...base,
      inspectionPDFEvidence: { ...VALID_EVIDENCE, sha256: "corto" },
    });
    await expect(invalid.validate()).rejects.toThrow();
  });
});
