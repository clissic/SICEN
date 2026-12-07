import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  carFineForVoid: vi.fn(),
  carFineVoid: vi.fn(),
}));

vi.mock("../api/client.js", () => api);
vi.mock("../components/Layout.jsx", () => ({
  Layout: ({ children }) => <div>{children}</div>,
}));
vi.mock("../components/CarFineProveViewer.jsx", () => ({
  CarFineProveViewer: () => null,
}));

import { VoidCarFinePage } from "./VoidCarFinePage.jsx";

const ACTIVE_FINE = {
  _id: "1",
  fine_number: 7,
  fine_article: "12",
  car_reg_number: "ABC1234",
  fine_proves: [],
  voidedAt: null,
};

const VOIDED_FINE = {
  ...ACTIVE_FINE,
  voidedAt: "2026-03-01T02:05:00.000Z",
  voidedBy: "admin@example.com",
  voidReason: "Multa cargada dos veces por error",
};

async function searchFine(user) {
  render(
    <MemoryRouter>
      <VoidCarFinePage />
    </MemoryRouter>
  );
  await user.type(screen.getByLabelText("N° multa"), "7");
  await user.click(screen.getByRole("button", { name: /Buscar/ }));
}

describe("VoidCarFinePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("pide un motivo y anula la multa con él", async () => {
    const user = userEvent.setup();
    api.carFineForVoid.mockResolvedValue({ ok: true, carFine: ACTIVE_FINE });
    api.carFineVoid.mockResolvedValue({ ok: true, msg: "Multa N°7 anulada correctamente." });
    await searchFine(user);
    await user.click(await screen.findByRole("button", { name: /ANULAR/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toMatch(/N° de multa:\s*7/);
    await user.type(
      screen.getByLabelText("Motivo de la anulación*"),
      "Multa cargada dos veces por error"
    );
    await user.click(screen.getByRole("button", { name: "Anular" }));
    await waitFor(() =>
      expect(api.carFineVoid).toHaveBeenCalledWith(
        7,
        "Multa cargada dos veces por error"
      )
    );
    expect(await screen.findByText("Multa N°7 anulada correctamente.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no llama a la API si el motivo es muy corto", async () => {
    const user = userEvent.setup();
    api.carFineForVoid.mockResolvedValue({ ok: true, carFine: ACTIVE_FINE });
    await searchFine(user);
    await user.click(await screen.findByRole("button", { name: /ANULAR/ }));
    await user.type(screen.getByLabelText("Motivo de la anulación*"), "corto");
    await user.click(screen.getByRole("button", { name: "Anular" }));
    expect(api.carFineVoid).not.toHaveBeenCalled();
  });

  it("muestra una multa ya anulada como tal y no ofrece anularla otra vez", async () => {
    const user = userEvent.setup();
    api.carFineForVoid.mockResolvedValue({ ok: true, carFine: VOIDED_FINE });
    await searchFine(user);
    expect(await screen.findByText("Registro anulado")).toBeTruthy();
    expect(screen.getByText(/Multa cargada dos veces por error/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /ANULAR/ })).toBeNull();
  });
});
