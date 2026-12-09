# Generates one WAV per line of assets/audio/guion_voces.json with a local Windows voice (offline).
# The script is grouped by activity ({ "seccion": { "clave": "texto" } }); keys are unique across sections.
# Only new keys or keys whose text changed are synthesised (a <key>.txt sidecar remembers the text).
# Keys listed in "_grabaciones_humanas" are skipped (a human recording replaces them).
# Prefers the OneCore voices (WinRT: Laura/Helena es-ES), falls back to SAPI.
# Usage (from the project root):  powershell -ExecutionPolicy Bypass -File tools\gen_voices.ps1 [-Voice Laura] [-Force]
param(
  [string]$Json = "assets\audio\guion_voces.json",
  [string]$Out = "build_cache\voices_wav",
  [string]$Voice = "Laura",
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Out | Out-Null
$OutAbs = (Resolve-Path $Out).Path
$doc = Get-Content $Json -Raw -Encoding UTF8 | ConvertFrom-Json
$human = @($doc._grabaciones_humanas)
$entries = @()
foreach ($sec in $doc.PSObject.Properties) {
  if ($sec.Name.StartsWith('_')) { continue }
  foreach ($e in $sec.Value.PSObject.Properties) {
    if ($human -contains $e.Name) { continue }
    $entries += [pscustomobject]@{ Name = $e.Name; Value = [string]$e.Value }
  }
}

function Escape-Xml([string]$s) { [Security.SecurityElement]::Escape($s) }

$useWinRT = $false
try {
  [void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
  [void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
  $synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
  $v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like 'es-*' -and $_.DisplayName -like "*$Voice*" } | Select-Object -First 1
  if (-not $v) { $v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like 'es-*' } | Select-Object -First 1 }
  if ($v) { $synth.Voice = $v; $useWinRT = $true; Write-Host "WinRT voice: $($v.DisplayName) [$($v.Language)]" }
} catch { Write-Host "WinRT unavailable: $($_.Exception.Message)" }

if (-not $useWinRT) {
  Add-Type -AssemblyName System.Speech
  $sapi = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $sapi.SelectVoice(($sapi.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'es-*' } | Select-Object -First 1).VoiceInfo.Name)
  Write-Host "SAPI voice: $($sapi.Voice.Name)"
}

$utf8 = New-Object System.Text.UTF8Encoding($false)
$n = 0
foreach ($e in $entries) {
  $wav = Join-Path $OutAbs ($e.Name + '.wav')
  $txt = Join-Path $OutAbs ($e.Name + '.txt')
  $same = (Test-Path $wav) -and (Test-Path $txt) -and ([IO.File]::ReadAllText($txt, $utf8) -ceq $e.Value)
  if ($same -and -not $Force) { continue }
  # Child-friendly delivery: slightly slower and a bit higher pitch.
  $ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='es-ES'><prosody rate='-8%' pitch='+6%'>" + (Escape-Xml $e.Value) + "</prosody></speak>"
  if ($useWinRT) {
    $stream = Await ($synth.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $size = [uint32]$stream.Size
    [void](Await ($reader.LoadAsync($size)) ([uint32]))
    $bytes = New-Object byte[] $size
    $reader.ReadBytes($bytes)
    [IO.File]::WriteAllBytes($wav, $bytes)
    $reader.Dispose(); $stream.Dispose()
  } else {
    $sapi.SetOutputToWaveFile($wav)
    $sapi.SpeakSsml($ssml)
    $sapi.SetOutputToNull()
  }
  [IO.File]::WriteAllText($txt, $e.Value, $utf8)
  $n++
}
Write-Host "generated $n WAV files in $Out ($($entries.Count) TTS lines, $($human.Count) human recordings)"
