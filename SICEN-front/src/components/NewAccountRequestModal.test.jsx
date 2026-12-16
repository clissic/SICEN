import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NewAccountRequestModal } from "./NewAccountRequestModal.jsx";

describe("NewAccountRequestModal", () => {
  it("avisa que la creación de cuentas está suspendida", () => {
    render(<NewAccountRequestModal open onClose={() => {}} />);
    expect(screen.getByRole("dialog").textContent).toMatch(
      "La creación de cuentas está momentáneamente suspendida."
    );
    expect(screen.queryByText("Funcionario de la Prefectura Nacional Naval")).toBeNull();
  });
});
