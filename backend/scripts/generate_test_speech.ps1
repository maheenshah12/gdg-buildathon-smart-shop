# Local Windows TTS fixture. Synthetic English speech, not a human recording.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$BackendRoot = Split-Path -Parent $PSScriptRoot
$AudioTarget = Join-Path $BackendRoot '.local\synthetic_stock_query.wav'
$SpeechEngine = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $Voices = $SpeechEngine.GetInstalledVoices()
    if ($Voices.Count -eq 0) { throw 'No Windows speech voice installed.' }
    $SpeechEngine.SetOutputToWaveFile($AudioTarget)
    $SpeechEngine.Speak('Show my current stock. This is a stock query. Do not record a sale or change inventory.')
    $SpeechEngine.SetOutputToNull()
    Write-Output "Created synthetic English speech fixture: $AudioTarget"
} finally { $SpeechEngine.Dispose() }
