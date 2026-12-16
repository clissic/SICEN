import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AIS_TOOL_URL,
  CATASTRO_TOOL_URL,
  OPENSEA_TOOL_URL,
  WINDY_TOOL_URL,
} from "../constants/externalTools.js";

const { authState } = vi.hoisted(() => ({
  authState: {
    user: { role: "user" },
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    completeMfaLogin: vi.fn(),
  },
}));

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => authState,
}));

vi.mock("../components/Layout.jsx", () => ({
  Layout: ({ children }) => <div>{children}</div>,
}));

import { LoginPage } from "./LoginPage.jsx";
import { ToolEmbedPage } from "./ToolEmbedPage.jsx";
import { ToolsMenuPage } from "./ToolsMenuPage.jsx";

function renderAt(path, element) {
  document.documentElement.setAttribute("data-bs-theme", "light");
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path.includes(":") ? path : "*"} element={element} />
      </Routes>
    </MemoryRouter>
  );
}

describe("sistemas externos y logo de desarrollador", () => {
  beforeEach(() => {
    authState.user = { role: "user" };
    authState.loading = false;
  });

  it("abre cada sistema de mapas en una pestaña nueva", () => {
    renderAt("/herramientas", <ToolsMenuPage />);
    const expected = [
      AIS_TOOL_URL,
      WINDY_TOOL_URL,
      CATASTRO_TOOL_URL,
      OPENSEA_TOOL_URL,
      "https://meteo.armada.mil.uy/",
      "https://weather.tst.katoennatie.com.uy/",
      "https://anteltv.com.uy/camaras",
      "https://www.anp.com.uy/inicio/puertos/montevideo/sistemas/consultas-sobre-arribos/consulta-de-arribos",
    ];
    for (const href of expected) {
      const link = document.querySelector(`a[href="${href}"]`);
      expect(link).toBeTruthy();
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel") || "").toMatch(/noreferrer/);
    }
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("la ruta vieja de una herramienta no embebe un iframe", () => {
    render(
      <MemoryRouter initialEntries={["/herramientas/ais"]}>
        <Routes>
          <Route path="/herramientas/:slug" element={<ToolEmbedPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(document.querySelector("iframe")).toBeNull();
    const link = document.querySelector(`a[href="${AIS_TOOL_URL}"]`);
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("el logo de desarrollador del login no es un enlace", () => {
    authState.user = null;
    renderAt("/login", <LoginPage />);
    const logo = screen.getByAltText("JPC");
    expect(logo.closest("a")).toBeNull();
    expect(logo.closest("button")).toBeNull();
    expect(document.body.textContent).not.toMatch(/jpc-dev\.uy/);
  });
});
