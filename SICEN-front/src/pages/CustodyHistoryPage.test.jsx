import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/client.js", () => ({
  custodyEntityHistory: vi.fn(),
  evidencePackageGenerate: vi.fn(),
  evidencePackageDownload: vi.fn(),
  evidencePackageVerify: vi.fn(),
}));

vi.mock("../components/Layout.jsx", () => ({
  Layout: ({ children }) => <div>{children}</div>,
}));

import { custodyEntityHistory } from "../api/client.js";
import { CustodyHistoryPage } from "./CustodyHistoryPage.jsx";

describe("CustodyHistoryPage", () => {
  beforeEach(() => {
    custodyEntityHistory.mockReset();
  });

  it("consulta historial y muestra cadena intacta", async () => {
    const user = userEvent.setup();
    custodyEntityHistory.mockResolvedValue({
      ok: true,
      chainIntact: true,
      evidenceIntact: true,
      chain: { ok: true, total: 2 },
      subject: {
        found: true,
        kind: "vehicle",
        title: "Fiat Uno",
        subtitle: "Multa de vehículo 123",
        fields: [{ label: "Matrícula", value: "ABC 1234" }],
      },
      entries: [
        {
          sequence: 1,
          at: "2026-01-01T12:00:00.000Z",
          action: "upload",
          actorEmail: "admin@example.com",
          actorRole: "admin",
          ip: "127.0.0.1",
          beforeHash: "",
          afterHash: "a".repeat(64),
          entryHash: "b".repeat(64),
        },
      ],
      hashChecks: [
        {
          url: "/uploads/carFineProves/1.jpg",
          sha256: "a".repeat(64),
          matches: true,
        },
      ],
    });

    render(
      <MemoryRouter>
        <CustodyHistoryPage />
      </MemoryRouter>
    );

    await user.type(
      screen.getByLabelText("Identificador"),
      "123"
    );
    await user.click(screen.getByRole("button", { name: "Consultar historial" }));

    expect(custodyEntityHistory).toHaveBeenCalledWith("carFine", "123");
    expect(
      await screen.findByText("La cadena de custodia está intacta.")
    ).toBeTruthy();
    expect(screen.getByText("Coincide")).toBeTruthy();
    expect(screen.getByText("Subida")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Fiat Uno" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Verificar cadena" })).toBeNull();
  });
});
