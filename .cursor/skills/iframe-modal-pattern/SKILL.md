---
name: iframe-modal-pattern
description: Abre sitios y sistemas externos de SICEN en una pestaña nueva, nunca en un iframe ni en un modal embebido. Usar al agregar o modificar tarjetas de Sistemas externos, herramientas, CIALA u otro sitio de terceros, y al tocar el logo de desarrollador del footer o del login.
---

# Sitios externos en pestaña nueva

Los sistemas y sitios de terceros se abren siempre en otra pestaña. No se
embeben en un iframe, ni en un modal, ni en una página del SPA.

El logo de desarrollador (JPC) del footer y del login es una imagen. No es
un enlace y no abre ningún sitio.

## Dónde viven las URLs

`SICEN-front/src/constants/externalTools.js` concentra las de Sistemas
externos: AIS (MarineTraffic), Windy, GeoCatastro y OpenSeaMap.

Otras URLs puntuales (CIALA, meteorología, cámaras, arribos) pueden quedar
junto a la tarjeta que las usa, con el mismo marcado de enlace.

## Reglas

1. La tarjeta es un `<a href={URL} target="_blank" rel="noopener noreferrer">`
   con `className="text-decoration-none d-block h-100"`.
2. Al lado del título va el ícono `bi bi-box-arrow-up-right` con
   `data-sicen-popover="Se abre en otra pestaña"`.
3. El aspecto de la tarjeta (`card h-100 shadow-sm`, imagen, ícono) se
   mantiene igual que el resto del hub.
4. Si queda una ruta vieja (`/herramientas/:slug`), `ToolEmbedPage` solo
   explica que el sistema se abre en otra pestaña y ofrece el mismo enlace.
   No vuelve a renderizar un iframe.
5. El logo JPC (`/img/LogoJPC.svg`) va en un `<img alt="JPC">` dentro del
   texto "Desarrollado por". Sin `<a>`, sin `<button>` y sin modal.

## Template — tarjeta de sistema externo

```jsx
<a
  className="text-decoration-none d-block h-100"
  href={SITE_URL}
  target="_blank"
  rel="noopener noreferrer"
>
  <div className="card h-100 shadow-sm">
    <div className="d-flex align-items-center gap-2 fw-semibold text-body">
      <span>SITIO</span>
      <i
        className="bi bi-box-arrow-up-right text-muted small"
        aria-hidden
        data-sicen-popover="Se abre en otra pestaña"
      />
    </div>
  </div>
</a>
```

## Template — logo de desarrollador

```jsx
<span>
  Desarrollado por{" "}
  <img
    className="jpc-footer-logo flex-shrink-0"
    src="/img/LogoJPC.svg"
    alt="JPC"
    decoding="async"
  />
</span>
```

## Ejemplos vivos

- Sistemas externos: `SICEN-front/src/pages/ToolsMenuPage.jsx` y
  `SICEN-front/src/constants/externalTools.js`.
- Ruta vieja sin iframe: `SICEN-front/src/pages/ToolEmbedPage.jsx`.
- CIALA: `SICEN-front/src/pages/EstadoRectorPuertosPage.jsx`.
- Logo sin enlace: footer de `SICEN-front/src/components/Layout.jsx` y pie
  de `SICEN-front/src/pages/LoginPage.jsx`.

## Antipatrones

- Volver a crear `IframeModal` o un `<iframe>` para un sitio de terceros.
- Hacer del logo JPC un botón o un enlace al portfolio.
- Dejar una tarjeta de Sistemas externos como `Link` interno a una vista
  embebida.
