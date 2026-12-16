<p align="center">
  <img src="icons/logo.svg" alt="siestab logo" width="88" height="88" />
</p>

<h1 align="center">siestab</h1>

<p align="center">
  <strong>Agente proactivo de liberación de memoria para Firefox (Manifest V3)</strong>
</p>

<p align="center">
  <a href="https://addons.mozilla.org/firefox/addon/siestab/"><img src="https://img.shields.io/badge/Firefox-Add--on-FF7139?logo=firefox&logoColor=white" alt="Firefox Add-on" /></a>
  <a href="https://github.com/JCarrascoF/siestab/actions/workflows/ci.yml"><img src="https://github.com/JCarrascoF/siestab/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg" alt="License: Apache 2.0" /></a>
</p>

<p align="center">
  <strong>Español</strong> · <a href="README.en.md">English</a>
</p>

---

**siestab** suspende automáticamente las pestañas inactivas tras un tiempo configurable (por defecto **5 minutos**) usando la API nativa `browser.tabs.discard()`, manteniendo intactos el título, el icono y el historial de navegación de cada pestaña.

A diferencia del mecanismo nativo de Firefox —que solo descarta pestañas cuando el sistema operativo entra en presión de memoria—, **siestab** actúa de forma continua y proactiva para mantener baja la huella de RAM en todo momento.

## Capturas

<p align="center">
  <img src="screenshots/popup-dark.png" alt="Popup principal con estadísticas, timeout y whitelist" width="280" />
  <img src="screenshots/popup-inspector-dark.png" alt="Panel Inspector en vivo" width="280" />
</p>

## Características

- **Suspensión automática configurable**: comprueba cada minuto las pestañas inactivas y descarta las que superen el tiempo configurado (`5 min` por defecto, ajustable entre `1` y `1440` min).
- **Protección inteligente**:
  - Nunca suspende la pestaña **activa**, **fijada** (*pinned*) ni las que reproducen **audio/vídeo**.
  - **Form Guard automático**: antes de suspender una pestaña, comprueba bajo demanda si tiene texto sin guardar en `<textarea>` o `<input>` y la protege (sin scripts permanentes corriendo en las páginas).
  - **Whitelist por dominio** (con soporte de subdominios y protocolo opcional): añade `youtube.com` para proteger también `www.youtube.com` o `music.youtube.com`.
- **Menú contextual en pestañas (clic derecho)**:
  - *Toggle site in siestab whitelist* (si la pestaña estaba suspendida, la recarga automáticamente al añadirla).
  - *Suspend this tab*.
- **Popup minimalista con Inspector en vivo**: resumen de pestañas de la ventana actual (*Open / Suspended / Ready*), edición rápida de timeout y whitelist, acción manual (*Suspend all inactive now* / `Alt+Shift+S`) y panel **Inspector** desplegable.
- **100% local y privado**: cero telemetría, cero cuentas, cero peticiones de red (`data_collection_permissions: ["none"]`).

## Instalación

Instala **siestab** directamente desde [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/siestab/).

## Requisitos y Build

- **Node.js** v20+ (probado con Node.js v24 y npm 11)

```bash
git clone https://github.com/JCarrascoF/siestab.git
cd siestab
npm ci
npm run build
```

Los artefactos compilados se generan en `build/`.

### Probar en Firefox (`about:debugging`)

1. Abre `about:debugging#/runtime/this-firefox` en Firefox.
2. Pulsa **Cargar complemento temporal...** (*Load Temporary Add-on...*).
3. Selecciona `build/manifest.json`.

*(Para uso permanente en Firefox estándar, empaqueta `build/` en un `.zip` y fírmalo como complemento privado/Unlisted en Mozilla Add-ons).*

## Licencia

Distribuido bajo licencia [Apache 2.0](LICENSE).
