# El Bosque de Lola — guía de desarrollo

Documentación técnica para compilar, publicar y mantener el juego. La presentación para familias y docentes está en [`README.md`](README.md), y el diseño de cada actividad, en [`GAME_DESIGN.md`](GAME_DESIGN.md).

- Repositorio: https://github.com/it-pablo/el-bosque-de-lola
- Versión online: https://it-pablo.github.io/el-bosque-de-lola/

## Stack

- **Vite + TypeScript** con un motor Canvas 2D propio (`src/engine/`: escenas, tweens, zonas de toque, audio y assets).
- Resolución lógica 640×480 (4:3), escalada con letterbox y nítida en cualquier pantalla.
- Todo el texto se dibuja con `text()` de `src/ui/draw.ts`, que lo pasa a **imprenta mayúscula** y lo ajusta al ancho disponible.
- 100 % offline: sin CDN, fuentes web ni pedidos a internet.

## Requisitos

| Para | Necesitás |
|---|---|
| Versión web (desarrollo y `dist/`) | Node.js 20 o más nuevo |
| Ejecutable de Windows (`.exe`) | Además: [Rust](https://rustup.rs) (toolchain `stable-x86_64-pc-windows-msvc`) y *Microsoft C++ Build Tools* con "Desarrollo para el escritorio con C++" |
| Regenerar las voces | La skill `kokoro-tts` en `~/.claude/skills/kokoro-tts/`, con su propio entorno Python y Kokoro-82M |

Si Node no está en el PATH (por ejemplo, con una instalación portátil), agregalo en cada consola de PowerShell antes de usar `npm`:

```powershell
$env:Path="$env:LOCALAPPDATA\Programs\nodejs-dl\node-v26.14.0-win-x64;$env:Path"
```

Una sola vez, para instalar las dependencias:

```powershell
npm install
```

## Desarrollo

```powershell
npm run dev
```

Abre el juego en http://localhost:5173/.

## Versión web offline (`dist/`)

```powershell
npm run build
```

- Genera `dist/`, unos 15 MB: `index.html`, un único JS, y `images/` y `audio/` copiados desde `assets/`.
- Vite solo copia `assets/` (ver `vite.config.ts`); ningún material de referencia ni intermedio entra al build.
- Las rutas son relativas (`base: './'`), así que `dist/` se puede copiar a cualquier carpeta o servidor.
- **Hay que servirla por HTTP**: el juego carga las voces con `fetch`, y el navegador lo bloquea si se abre `index.html` con doble clic (`file://`). Para probarla sin internet:

  ```powershell
  npm run preview
  ```

  Abre `dist/` en http://localhost:4173/. Cualquier servidor estático local sirve igual. Para usarla sin servidor, está el ejecutable de Windows.

## Publicación en GitHub Pages

Cada push a `main` vuelve a publicar el juego con el workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): `npm ci`, `npm run build` y despliegue de `dist/` en GitHub Pages. Para seguirlo desde la consola:

```powershell
gh run watch
```

## Ejecutable nativo para Windows 10/11 (Tauri 2)

El proyecto Tauri está en `src-tauri/`:

| Archivo | Qué es |
|---|---|
| `tauri.conf.json` | Configuración: ventana, CSP solo local, instaladores en español |
| `src/main.rs` | Programa nativo mínimo |
| `icons/` | Íconos generados desde `app-icon.svg`, que es Lola |
| `capabilities/default.json` | Permisos: ninguno extra |

El juego web (`dist/`) queda **embebido dentro del ejecutable**. Para compilar, con Rust instalado:

```powershell
npm run app:build
```

Ese comando corre `npm run build` y después compila en modo release. El resultado queda en `src-tauri\target\release\`:

| Archivo | Qué es |
|---|---|
| `el-bosque-de-lola.exe` | El juego, como ejecutable suelto |
| `bundle\nsis\El Bosque de Lola_0.1.0_x64-setup.exe` | Instalador NSIS, el recomendado: no pide administrador |
| `bundle\msi\El Bosque de Lola_0.1.0_x64_es-ES.msi` | Instalador MSI, para escuelas o despliegues con GPO |

Para probar la app de escritorio con recarga en vivo:

```powershell
npm run app:dev
```

### WebView2

Tauri usa el motor WebView2 de Windows:

- **Windows 11** ya lo trae.
- **Windows 10** con las actualizaciones al día casi siempre también.

El instalador incluye el *bootstrapper* (`webviewInstallMode: embedBootstrapper`). Si a la PC le falta WebView2, el bootstrapper lo descarga, **y para eso sí necesita internet una única vez**.

Para instalar en PCs que nunca tienen conexión, cambiá en `src-tauri/tauri.conf.json`:

```json
"webviewInstallMode": { "type": "offlineInstaller" }
```

El instalador pasa a pesar unos 130 MB más, pero no necesita internet nunca.

### Progreso guardado

- Los jugadores y sus insignias se guardan en el `localStorage` del navegador, con la clave `bosque-lector.players.v1`. La clave conserva el nombre anterior a propósito, para no perder los perfiles ya creados.
- En la app de Windows, WebView2 los guarda en `%LOCALAPPDATA%\com.bosquelector.juego\` y sobreviven a las actualizaciones. Por el mismo motivo, el identificador de la app (`com.bosquelector.juego`) no cambia.

## Voces

El guion está en `assets/audio/guion_voces.json`. Se escribe con mayúsculas y minúsculas normales, tildes y signos, para que la entonación sea natural. Para regenerar solo las líneas nuevas o cambiadas:

```powershell
powershell -ExecutionPolicy Bypass -File tools\gen_voices_kokoro.ps1
```

- Usa **Kokoro-82M** (TTS neuronal, offline, en CPU) con la voz `ef_dora`, a velocidad 0.9 (pausada y clara para chicos de 4 a 6 años) y con pronunciación latinoamericana (`es-419`: seseo y yeísmo).
- Opciones: `-Voz em_alex`, `-Velocidad 0.85`, `-Solo clave1,clave2`, `-Forzar` para rehacer todo.
- Genera los clips OGG y MP3 en `assets/audio/es/` y borra los que quedaron huérfanos.
- Los hashes de lo ya generado van a `build_cache/kokoro_hashes.json`, fuera del build.
- Para usar una voz humana: grabá el texto, guardalo como `assets/audio/es/<clave>.ogg` y agregá la clave a `_grabaciones_humanas` en el guion, así el TTS no la pisa.
- El flujo anterior con la voz de Windows sigue disponible: `tools\gen_voices.ps1` y después `tools\encode_voices.py`.
- Si falta un clip, el juego usa la voz del sistema con el mismo texto.
