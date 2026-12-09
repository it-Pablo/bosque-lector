# El Bosque de Lola

Juego educativo para chicos de 4 a 6 años, en español rioplatense: 4 zonas, 8 actividades y un álbum de 12 insignias, con la guía de Lola la lechuza. Todo el arte, las voces y los textos son propios. Funciona **100 % sin internet**.

- Diseño del juego: [`GAME_DESIGN.md`](GAME_DESIGN.md)
- Reglas del proyecto: [`CLAUDE.md`](CLAUDE.md). `raw_iso/` y `_reference_extract/` son solo referencia y **nunca** se distribuyen.

## Jugar online

**https://it-pablo.github.io/bosque-lector/**

Cada push a `main` lo vuelve a publicar solo, con el workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): `npm ci`, `npm run build` y despliegue de `dist/` en GitHub Pages.

## Requisitos

| Para | Necesitás |
|---|---|
| Versión web (desarrollo y `dist/`) | Node.js 20 o más nuevo |
| Ejecutable de Windows (`.exe`) | Además: [Rust](https://rustup.rs) (toolchain `stable-x86_64-pc-windows-msvc`) y *Microsoft C++ Build Tools* con "Desarrollo para el escritorio con C++" |
| Regenerar las voces | La skill global `kokoro-tts` en `~/.claude/skills/kokoro-tts/`, que tiene su propio entorno Python con Kokoro-82M |

En esta PC Node no está en el PATH. Antes de cualquier comando `npm`, en cada consola de PowerShell:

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
- No hay CDN, fuentes web ni pedidos a internet.
- `raw_iso/`, `_reference_extract/` y `build_cache/` no entran nunca: Vite solo copia `assets/` (ver `vite.config.ts`).
- Las rutas son relativas (`base: './'`), así que `dist/` se puede copiar a cualquier carpeta o servidor.
- **Hay que servirla por HTTP**: el juego carga las voces con `fetch`, y el navegador lo bloquea si se abre `index.html` con doble clic (`file://`). Para probarla sin internet:

  ```powershell
  npm run preview
  ```

  Abre `dist/` en http://localhost:4173/. Cualquier servidor estático local sirve igual. Para usarla sin servidor, está el ejecutable de Windows.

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
| `bosque-lector.exe` | El juego, como ejecutable suelto |
| `bundle\nsis\El Bosque de Lola_0.1.0_x64-setup.exe` | Instalador recomendado: no pide administrador |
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

- Los jugadores y sus insignias se guardan en el `localStorage` del navegador.
- En la app de Windows, WebView2 los guarda en `%LOCALAPPDATA%\com.bosquelector.juego\`, y sobreviven a las actualizaciones.

## Voces

El guion está en `assets/audio/guion_voces.json`. Para regenerar solo las líneas nuevas o cambiadas:

```powershell
powershell -ExecutionPolicy Bypass -File tools\gen_voices_kokoro.ps1
```

- Usa **Kokoro-82M** (TTS neuronal, offline, en CPU) con la voz `ef_dora`, a velocidad 0.9 (pausada y clara para chicos de 4 a 6 años) y con pronunciación latinoamericana (`es-419`: seseo y yeísmo).
- Opciones: `-Voz em_alex`, `-Velocidad 0.85`, `-Solo clave1,clave2`, `-Forzar` para rehacer todo.
- Los hashes de lo ya generado van a `build_cache/kokoro_hashes.json`, fuera del build.
- El flujo anterior con la voz de Windows sigue disponible: `tools\gen_voices.ps1` y después `tools\encode_voices.py`. Las voces viejas quedaron respaldadas en `build_cache/voces_windows_tts/`.

- Genera los clips OGG y MP3 en `assets/audio/es/` y borra los que quedaron huérfanos.
- Para usar una voz humana: grabá el texto, guardalo como `assets/audio/es/<clave>.ogg` y agregá la clave a `_grabaciones_humanas` en el guion, así el TTS no la pisa.
- Si falta un clip, el juego usa la voz del sistema con el mismo texto.
