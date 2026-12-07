import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/client.js", () => ({
  evidencePackageGenerate: vi.fn(),
  evidencePackageDownload: vi.fn(),
  evidencePackageVerify: vi.fn(),
}));

import {
  evidencePackageDownload,
  evidencePackageGenerate,
  evidencePackageVerify,
} from "../api/client.js";
import { EvidencePackageActions } from "./EvidencePackageActions.jsx";

describe("EvidencePackageActions", () => {
  beforeEach(() => {
    evidencePackageGenerate.mockReset();
    evidencePackageDownload.mockReset();
    evidencePackageVerify.mockReset();
  });

  it("genera el paquete y habilita la descarga", async () => {
    const user = userEvent.setup();
    evidencePackageGenerate.mockResolvedValue({
      ok: true,
      packageId: "11111111-1111-1111-1111-111111111111",
      generatedAtUtc: "2026-01-01T00:00:00.000Z",
      expiresAtUtc: "2026-01-01T00:15:00.000Z",
      zipSha256: "a".repeat(64),
    });

    render(
      <EvidencePackageActions entityType="carFine" entityId="42" />
    );

    await user.click(
      screen.getByRole("button", { name: /Generar paquete de evidencia/i })
    );

    expect(evidencePackageGenerate).toHaveBeenCalledWith("carFine", "42");
    expect(await screen.findByText(/Huella ZIP/i)).toBeTruthy();

    const downloadBtn = screen.getByRole("button", { name: /Descargar/i });
    expect(downloadBtn.disabled).toBe(false);
    await user.click(downloadBtn);
    expect(evidencePackageDownload).toHaveBeenCalled();
  });

  it("muestra estado de verificación cuando el ZIP está íntegro", async () => {
    const user = userEvent.setup();
    evidencePackageVerify.mockResolvedValue({
      ok: true,
      intact: true,
      filesChecked: 3,
    });

    render(
      <EvidencePackageActions entityType="shipFine" entityId="7" />
    );

    const input = document.querySelector('input[type="file"]');
    const file = new File([new Uint8Array([1, 2, 3])], "paquete.zip", {
      type: "application/zip",
    });
    await user.upload(input, file);

    expect(await screen.findByText(/El paquete está íntegro/i)).toBeTruthy();
    expect(evidencePackageVerify).toHaveBeenCalled();
  });
});
