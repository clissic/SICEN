import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { Packer } from "docx";
import { buildPresentacionDocument } from "./presentacionDocx.js";

function documentXml(bytes) {
  const data = Buffer.from(bytes);
  let offset = 0;
  while (offset + 30 < data.length) {
    if (data.readUInt32LE(offset) !== 0x04034b50) break;
    const method = data.readUInt16LE(offset + 8);
    const compressedSize = data.readUInt32LE(offset + 18);
    const nameLength = data.readUInt16LE(offset + 26);
    const extraLength = data.readUInt16LE(offset + 28);
    const name = data.slice(offset + 30, offset + 30 + nameLength).toString();
    const start = offset + 30 + nameLength + extraLength;
    const payload = data.slice(start, start + compressedSize);
    if (name === "word/document.xml") {
      if (method === 0) return payload.toString("utf8");
      return inflateRawSync(payload).toString("utf8");
    }
    offset = start + compressedSize;
  }
  return "";
}

function tinyPng() {
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function sampleArticle() {
  const article = document.createElement("article");
  article.innerHTML = `
    <div class="presentacion__actions">Exportar</div>
    <p class="presentacion__kicker">Prefectura Nacional Naval</p>
    <h1>SICEN — Sistema Centinela</h1>
    <p class="text-muted">Estado del sistema a diciembre de 2026.</p>
    <p class="presentacion__lead">Texto de apertura del sistema.</p>
    <nav><a href="#uno">Qué tiene desarrollado hoy</a></nav>
    <h2>1. Qué tiene desarrollado hoy</h2>
    <p>Un párrafo con <strong>énfasis</strong>.</p>
    <ul><li>Primera viñeta</li></ul>
    <table>
      <thead><tr><th>Área</th><th>Qué permite</th></tr></thead>
      <tbody><tr><th>El Centinela</th><td>Mapa operativo</td></tr></tbody>
    </table>
    <pre><code>ca8f60b2</code></pre>
  `;
  return article;
}

describe("presentación docx", () => {
  it("arma un documento con carátula y el contenido de la página", async () => {
    const blob = await Packer.toBlob(buildPresentacionDocument(sampleArticle(), tinyPng()));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const packed = new TextDecoder().decode(bytes);
    const xml = documentXml(bytes);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(packed).toContain("word/media/");
    expect(xml).toContain("PREFECTURA NACIONAL NAVAL");
    expect(xml).toContain("Sistema Centinela");
    expect(xml).toContain("Texto de apertura del sistema.");
    expect(xml).toContain("Qué tiene desarrollado hoy");
    expect(xml).toContain("El Centinela");
    expect(xml).toContain("ca8f60b2");
  });
});
