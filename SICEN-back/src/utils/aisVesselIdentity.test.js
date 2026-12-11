import { describe, expect, it } from "vitest";
import { identityFromMessages, identityFromRaw } from "./aisVesselIdentity.js";

describe("aisVesselIdentity", () => {
  it("lee nombre, OMI y tipo de un ShipStaticData", () => {
    const raw = JSON.stringify({
      MessageType: "ShipStaticData",
      MetaData: { ShipName: "  PESQUERO ÑANDÚ  " },
      Message: {
        ShipStaticData: {
          Name: "PESQUERO ÑANDÚ",
          CallSign: "CX ABC",
          ImoNumber: 9876543,
          Type: 30,
          Destination: "MONTEVIDEO",
          Dimension: { A: 20, B: 8, C: 3, D: 3 },
          MaximumStaticDraught: 3.2,
        },
      },
    });
    const id = identityFromRaw(raw);
    expect(id.name).toBe("PESQUERO ÑANDÚ");
    expect(id.imo).toBe("9876543");
    expect(id.callsign).toBe("CX ABC");
    expect(id.shipType).toBe("Pesca");
    expect(id.destination).toBe("MONTEVIDEO");
    expect(id.lengthM).toBe(28);
    expect(id.beamM).toBe(6);
    expect(id.draughtM).toBe(3.2);
  });

  it("el mensaje más nuevo completa lo que el anterior no trae", () => {
    const id = identityFromMessages([
      {
        raw: JSON.stringify({
          Message: {
            ShipStaticData: { Name: "VIEJO", ImoNumber: 1111111 },
          },
        }),
      },
      {
        raw: JSON.stringify({
          MetaData: { ShipName: "NUEVO" },
          Message: { PositionReport: {} },
        }),
      },
    ]);
    expect(id.name).toBe("NUEVO");
    expect(id.imo).toBe("1111111");
  });

  it("ignora una línea NMEA", () => {
    expect(identityFromRaw("!AIVDM,1,1,,A,13u?etP,0*5D").name).toBe("");
  });
});
