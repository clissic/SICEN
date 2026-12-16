import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    logout: vi.fn(),
  }),
}));

import { Layout } from "./Layout.jsx";

describe("logo de desarrollador del footer", () => {
  it("es una imagen y no lleva a ningún sitio", () => {
    document.documentElement.setAttribute("data-bs-theme", "light");
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    });
    render(
      <MemoryRouter>
        <Layout>
          <div>contenido</div>
        </Layout>
      </MemoryRouter>
    );
    const logo = screen.getByAltText("JPC");
    expect(logo.closest("a")).toBeNull();
    expect(logo.closest("button")).toBeNull();
    expect(document.body.textContent).not.toMatch(/jpc-dev\.uy/);
  });
});
