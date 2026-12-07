import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VoidReasonModal } from "./VoidReasonModal.jsx";

const GOOD_REASON = "Multa cargada dos veces por error";

function setup(props = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  render(
    <VoidReasonModal
      open
      title="Anular multa"
      summary={<p>N° de multa: 7</p>}
      onClose={onClose}
      onConfirm={onConfirm}
      {...props}
    />
  );
  return { onClose, onConfirm };
}

describe("VoidReasonModal", () => {
  it("no renderiza nada si está cerrado", () => {
    render(<VoidReasonModal open={false} onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("muestra el resumen del registro y aclara que no se borra", () => {
    setup();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("N° de multa: 7")).toBeTruthy();
    expect(screen.getByText(/El registro no se borra/)).toBeTruthy();
  });

  it("no confirma sin motivo suficiente y muestra el error", async () => {
    const user = userEvent.setup();
    const { onConfirm } = setup();
    await user.type(screen.getByLabelText("Motivo de la anulación*"), "corto");
    await user.click(screen.getByRole("button", { name: "Anular" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/mínimo 10 caracteres/);
  });

  it("confirma con el motivo sin espacios sobrantes", async () => {
    const user = userEvent.setup();
    const { onConfirm } = setup();
    await user.type(
      screen.getByLabelText("Motivo de la anulación*"),
      `  ${GOOD_REASON}  `
    );
    await user.click(screen.getByRole("button", { name: "Anular" }));
    expect(onConfirm).toHaveBeenCalledWith(GOOD_REASON);
  });

  it("muestra el error si el servidor rechaza la anulación", async () => {
    const user = userEvent.setup();
    const { onConfirm } = setup();
    onConfirm.mockRejectedValue(new Error("La multa ya estaba anulada."));
    await user.type(screen.getByLabelText("Motivo de la anulación*"), GOOD_REASON);
    await user.click(screen.getByRole("button", { name: "Anular" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("La multa ya estaba anulada.")
    );
  });

  it("cierra con Cancelar y con Escape", async () => {
    const user = userEvent.setup();
    const { onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("bloquea los botones mientras guarda", () => {
    const { onClose } = setup({ saving: true });
    expect(screen.getByRole("button", { name: "Cancelar" }).disabled).toBe(true);
    expect(screen.getByRole("button", { name: /Anulando/ }).disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
