import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/client.js", () => ({
  originDataAisByMmsi: vi.fn(),
  originDataPin: vi.fn(),
}));

vi.mock("../components/Layout.jsx", () => ({
  Layout: ({ children }) => <div>{children}</div>,
}));

import { originDataAisByMmsi } from "../api/client.js";
import { OriginDataPage } from "./OriginDataPage.jsx";

describe("OriginDataPage", () => {
  beforeEach(() => {
    originDataAisByMmsi.mockReset();
  });

  it("consulta mensajes y muestra verificación de hash", async () => {
    const user = userEvent.setup();
    originDataAisByMmsi.mockResolvedValue({
      ok: true,
      mmsi: "123456789",
      vessel: {
        mmsi: "123456789",
        name: "PESQUERO ÑANDÚ",
        imo: "9876543",
        callsign: "CX ABC",
        flag: "Uruguay",
        shipType: "Pesca",
        nameSource: "registro",
        inRegistry: true,
        registry: { vesselType: "Pesquero", nationalRegistryNumber: "1234" },
      },
      evidenceIntact: true,
      messages: [
        {
          _id: "1",
          receivedAt: "2026-03-01T12:00:00.000Z",
          source: "aisstream",
          messageTime: null,
          rawSha256: "a".repeat(64),
          raw: '{"MessageType":"PositionReport"}',
        },
      ],
      gaps: [
        {
          _id: "g1",
          gapStartedAt: "2026-03-01T10:00:00.000Z",
          gapEndedAt: "2026-03-01T11:00:00.000Z",
          gapMinutes: 60,
          thresholdMinutes: 15,
          beforeSource: "aisstream",
          afterSource: "aisstream",
        },
      ],
      hashChecks: [{ id: "1", rawSha256: "a".repeat(64), matches: true }],
    });

    render(
      <MemoryRouter>
        <OriginDataPage />
      </MemoryRouter>
    );

    await user.clear(screen.getByLabelText("MMSI"));
    await user.type(screen.getByLabelText("MMSI"), "123456789");
    await user.click(screen.getByRole("button", { name: "Consultar" }));

    expect(originDataAisByMmsi).toHaveBeenCalled();
    expect(
      await screen.findByText("Las huellas de los mensajes coinciden.")
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "PESQUERO ÑANDÚ" })).toBeTruthy();
    expect(screen.getByText("9876543")).toBeTruthy();
    expect(screen.getByText("Huecos de señal (1)")).toBeTruthy();
    expect(screen.getByText("OK")).toBeTruthy();
  });
});
