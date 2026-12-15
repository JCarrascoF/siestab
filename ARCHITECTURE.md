# siestab — Arquitectura

Extensión Firefox Manifest V3 que actúa como **agente proactivo de liberación de memoria**: suspende pestañas inactivas de forma autónoma (sin esperar a presión de memoria del SO) para minimizar la huella RAM del navegador.

## Diferencia con el mecanismo nativo de Firefox
Firefox solo discarda pestañas bajo presión de memoria del sistema. **siestab** aplica una política de tiempo de inactividad configurable para liberar memoria de forma **proactiva y continua**, manteniendo siempre el histórico visual de pestañas.

## Estructura de archivos

```
siestab/
├── manifest.json            # MV3 manifest para Firefox
├── icons/
│   └── logo.svg             # Icono vectorial de la extensión
├── src/
│   ├── background.ts        # Event page principal (alarms, contextMenus, commands, Form Guard, badge)
│   ├── core/
│   │   ├── types.ts         # Tipos compartidos (TabInfo, Settings, WhitelistEntry)
│   │   ├── config.ts        # Lectura/escritura de settings vía browser.storage.local
│   │   ├── whitelist.ts     # Lógica de match de dominios (exacto + subdominios + protocolo)
│   │   └── tab-suspender.ts # Lógica pura: decidir si una pestaña se suspende
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.ts         # Lógica del popup + Inspector en vivo
│   └── constants.ts         # Valores por defecto (5 min, alarma 1 min)
├── build/                   # Artefactos compilados (gitignored)
├── esbuild.config.mjs       # Bundler IIFE para background.ts y popup.ts
├── package.json
└── tsconfig.json
```

## Capas principales

- **`constants.ts`**: timeout por defecto (`5` min), intervalo de alarma (`1` min) y nombre de la alarma.
- **`core/types.ts`**: tipos compartidos (`Settings`, `WhitelistEntry`, `TabInfo`).
- **`core/config.ts`**: wrapper sobre `browser.storage.local` (`getSettings`, `updateSettings`, `loadDefaults`).
- **`core/whitelist.ts`**: lógica pura de coincidencia de dominios (soporta subdominios y protocolo opcional `http://` / `https://`).
- **`core/tab-suspender.ts`**: motor puro de decisión (`decide`, `debugDecide`). Excluye pestañas activas, fijadas, con audio, ya descartadas (`discarded`) o en whitelist.
- **`background.ts`**: event page MV3 que orquesta `browser.alarms`, ejecuta el **Form Guard** bajo demanda (`browser.scripting.executeScript`) antes de llamar a `browser.tabs.discard()`, gestiona el menú contextual (`contextMenus`), el atajo (`Alt+Shift+S`) y el badge de pestañas suspendidas.
- **`popup/`**: interfaz vanilla HTML/CSS/TS con soporte automático de tema claro/oscuro (`prefers-color-scheme`), edición de timeout/whitelist, acciones rápidas e Inspector de pestañas de la ventana actual.

## Build
`npm run build` compila con `tsc`, bundlea `src/background.ts` y `src/popup/popup.ts` como IIFE con `esbuild` y copia los assets estáticos (`popup.html`, `popup.css`, `icons/logo.svg`) en `build/`.
