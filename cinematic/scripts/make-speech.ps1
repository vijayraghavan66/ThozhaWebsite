# Generates the illustrative spoken samples with the Windows SAPI voices installed on the build machine
# (Microsoft David = male sample, Microsoft Zira = female sample) and records per-word timings for captions/lip sync.
# Output: public/speech/<id>.wav (converted to .mp3 by scripts/make-speech.mjs) and public/speech/lines.json
# Usage: powershell -ExecutionPolicy Bypass -File scripts/make-speech.ps1
Add-Type -AssemblyName System.Speech
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'public\speech'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$lines = @(
  @{ id = 'req_build';    voice = 'Microsoft David Desktop'; rate = 0;  text = 'Thozha, build me a portfolio website.' },
  @{ id = 'req_talk';     voice = 'Microsoft David Desktop'; rate = 0;  text = 'Thozha, how are you today?' },
  @{ id = 'req_research'; voice = 'Microsoft David Desktop'; rate = 0;  text = 'Thozha, research bearings for my hexapod and write me a summary.' },
  @{ id = 'resp_talk';    voice = 'Microsoft Zira Desktop';  rate = 0;  text = 'I am doing well, thank you. What would you like to work on?' },
  @{ id = 'resp_build';   voice = 'Microsoft Zira Desktop';  rate = 0;  text = 'On it. I will build it in the background and tell you when the preview is ready.' },
  @{ id = 'resp_done';    voice = 'Microsoft Zira Desktop';  rate = 0;  text = 'Your portfolio is ready. The preview passed its checks.' },
  @{ id = 'mid_talk';     voice = 'Microsoft David Desktop'; rate = 0;  text = 'While that runs, what is the weather like tomorrow?' },
  @{ id = 'mid_answer';   voice = 'Microsoft Zira Desktop';  rate = 0;  text = 'Tomorrow looks clear, with a high of twenty nine degrees.' },
  @{ id = 'f_normal';     voice = 'Microsoft Zira Desktop';  rate = 0;  text = 'Hello. This is a female sample voice. I can speak at a relaxed pace.' },
  @{ id = 'f_fast';       voice = 'Microsoft Zira Desktop';  rate = 4;  text = 'Or a little faster, when you are in a hurry.' },
  @{ id = 'm_normal';     voice = 'Microsoft David Desktop'; rate = 0;  text = 'Hello. This is a male sample voice. I can speak at a relaxed pace.' },
  @{ id = 'm_fast';       voice = 'Microsoft David Desktop'; rate = 4;  text = 'Or a little faster, when you are in a hurry.' },
  @{ id = 'teach';        voice = 'Microsoft David Desktop'; rate = 0;  text = 'Watch me do this once, then you can suggest it as a workflow.' }
)
$meta = @()
foreach ($l in $lines) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice($l.voice); $s.Rate = $l.rate
  $words = New-Object System.Collections.ArrayList
  $null = Register-ObjectEvent -InputObject $s -EventName SpeakProgress -SourceIdentifier "sp_$($l.id)" -Action {
    $null = $Event.MessageData.Add(@{ w = $EventArgs.Text; t = [math]::Round($EventArgs.AudioPosition.TotalSeconds, 3) })
  } -MessageData $words
  $wav = Join-Path $dir "$($l.id).wav"
  $s.SetOutputToWaveFile($wav)
  $s.Speak($l.text)
  Start-Sleep -Milliseconds 200
  $s.SetOutputToNull(); $s.Dispose()
  Unregister-Event -SourceIdentifier "sp_$($l.id)"
  $meta += @{ id = $l.id; voice = $l.voice; text = $l.text; words = @($words) }
}
$meta | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 (Join-Path $dir 'lines.json')
Get-ChildItem $dir | ForEach-Object { "$($_.Name) $($_.Length)" }
