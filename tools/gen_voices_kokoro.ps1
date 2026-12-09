# Genera las voces de El Bosque de Lola con la skill global kokoro-tts (Kokoro-82M, offline, CPU).
# Lee assets/audio/guion_voces.json y escribe assets/audio/es/<clave>.ogg y .mp3 (mono, 24 kHz, sin silencios, -1 dBFS).
# - Solo regenera las líneas nuevas o cuyo texto cambió. Los hashes van a build_cache/, que no entra en el build.
# - Las claves de "_grabaciones_humanas" nunca se pisan.
# - Borra los audios de claves que ya no están en el guion.
# - Variante es-419 (español latinoamericano: seseo y yeísmo); "es" cecea.
# Uso (desde la raíz):  powershell -ExecutionPolicy Bypass -File tools\gen_voices_kokoro.ps1 [-Voz ef_dora] [-Velocidad 0.9] [-Variante es-419] [-Forzar] [-Solo clave1,clave2]
param(
  [string]$Voz = "ef_dora",
  [string]$Variante = "es-419",
  [double]$Velocidad = 0.9,
  [switch]$Forzar,
  [string]$Solo = ""
)
$ErrorActionPreference = 'Stop'
$skill = Join-Path $env:USERPROFILE ".claude\skills\kokoro-tts"
$py = Join-Path $skill ".venv\Scripts\python.exe"
$gen = Join-Path $skill "scripts\generar_voz.py"
if (-not (Test-Path $py)) { throw "Falta la skill kokoro-tts en $skill (ver su SKILL.md)" }
New-Item -ItemType Directory -Force "build_cache" | Out-Null
$pyArgs = @($gen,
  "--lote", "assets\audio\guion_voces.json",
  "--carpeta-salida", "assets\audio\es",
  "--formatos", "ogg,mp3",
  "--voz", $Voz,
  "--idioma", "e",
  "--variante", $Variante,
  "--velocidad", $Velocidad.ToString([Globalization.CultureInfo]::InvariantCulture),
  "--campo-excluidas", "_grabaciones_humanas",
  "--archivo-hashes", "build_cache\kokoro_hashes.json",
  "--limpiar-huerfanos")
if ($Forzar) { $pyArgs += "--forzar" }
if ($Solo) { $pyArgs += @("--solo", $Solo) }
& $py @pyArgs
exit $LASTEXITCODE
