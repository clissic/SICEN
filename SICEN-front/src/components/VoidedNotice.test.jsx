import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { VoidedNotice } from "./VoidedNotice.jsx";

describe("VoidedNotice", () => {
  it("no muestra nada para registros vigentes", () => {
    const { container } = render(<VoidedNotice record={{ voidedAt: null }} />);
    expect(container.firstChild).toBeNull();
    const legacy = render(<VoidedNotice record={{ fine_number: 1 }} />);
    expect(legacy.container.firstChild).toBeNull();
  });

  it("muestra que está anulado con motivo, autor y fecha UTC", () => {
    render(
      <VoidedNotice
        record={{
          voidedAt: "2026-03-01T02:05:00.000Z",
          voidedBy: "admin@example.com",
          voidReason: "Multa cargada dos veces por error",
        }}
      />
    );
    expect(screen.getByText("Registro anulado")).toBeTruthy();
    expect(screen.getByText(/Multa cargada dos veces por error/)).toBeTruthy();
    expect(
      screen.getByText(/admin@example.com el 01\/03\/2026 02:05 UTC/)
    ).toBeTruthy();
  });
});
