import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BorderPatrolWeeklyRegistry } from "./BorderPatrolWeeklyRegistry.jsx";

describe("BorderPatrolWeeklyRegistry", () => {
  it("muestra todas las semanas y resalta la fila elegida", async () => {
    const user = userEvent.setup();
    render(
      <BorderPatrolWeeklyRegistry
        year={2026}
        month={6}
        onYearChange={() => {}}
        onMonthChange={() => {}}
        patrols={[]}
        loading={false}
      />
    );

    const rows = document.querySelectorAll(".empre-month-sheet tbody tr");
    expect(rows.length).toBeGreaterThan(1);
    expect(rows[0].classList.contains("is-selected")).toBe(true);
    expect(rows[1].classList.contains("is-selected")).toBe(false);

    await user.click(screen.getByRole("button", { name: /Semana 2/ }));

    expect(rows[0].classList.contains("is-selected")).toBe(false);
    expect(rows[1].classList.contains("is-selected")).toBe(true);
  });
});