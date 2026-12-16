import { Link, useParams } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";
import {
  AIS_TOOL_URL,
  CATASTRO_TOOL_URL,
  OPENSEA_TOOL_URL,
  WINDY_TOOL_URL,
} from "../constants/externalTools.js";

const TOOLS = {
  ais: {
    title: "Sistema de Identificación Automática",
    subtitle: "Interfaz de MarineTraffic.",
    externalUrl: AIS_TOOL_URL,
  },
  meteo: {
    title: "Vientos y Temperaturas",
    subtitle: "Interfaz de Windy.",
    externalUrl: WINDY_TOOL_URL,
  },
  catastro: {
    title: "Información Catastral",
    subtitle: "Interfaz de GeoCatastro.",
    externalUrl: CATASTRO_TOOL_URL,
  },
  opensea: {
    title: "Carta Náutica",
    subtitle: "Interfaz de OpenSeaMap.",
    externalUrl: OPENSEA_TOOL_URL,
  },
};

export function ToolEmbedPage() {
  const { slug } = useParams();
  const tool = TOOLS[slug];

  if (!tool) {
    return (
      <Layout>
        <div className="container py-4">
          <div className="alert alert-warning mb-3">Herramienta no encontrada.</div>
          <Link className="btn btn-outline-secondary btn-sm" to="/herramientas">
            Volver
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <div>
            <h3 className="m-0">{tool.title}</h3>
            <div className="text-muted small mt-1">{tool.subtitle}</div>
          </div>
          <Link className="btn btn-outline-secondary btn-sm" to="/herramientas">
            Volver
          </Link>
        </div>
        <div className="card shadow-sm">
          <div className="card-body">
            <p className="mb-3">Este sistema se abre en otra pestaña.</p>
            <a
              className="btn btn-primary"
              href={tool.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir {tool.title}
              <i className="bi bi-box-arrow-up-right ms-2" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </Layout>
  );
}
