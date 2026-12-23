#!/usr/bin/env bash
# Собирает public/piano из записей Salamander Grand Piano V3 (Alexander Holm, CC BY 3.0).
# Запускать нужно, только если меняется набор нот или качество: готовые файлы лежат в репозитории.
# Нужны npm и ffmpeg.
set -euo pipefail
out="$(cd "$(dirname "$0")/.." && pwd)/public/piano"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
declare -A step=([C]=0 [D#]=3 [F#]=6 [A]=9)
for layer in 4 8 12; do
  mkdir -p "$tmp/$layer" "$out/$layer"
  (cd "$tmp" && tar xzf "$(npm pack --silent "@audio-samples/piano-velocity$layer@1.0.5")" -C "$layer")
  for name in A1 C2 D#2 F#2 A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5 D#5 F#5 A5 C6 D#6 F#6 A6 C7; do
    midi=$(( (${name: -1} + 1) * 12 + ${step[${name%?}]} ))
    # Тишину перед ударом убираем, хвост плавно гасим. Высокие ноты и сами звучат недолго,
    # а короткие записи экономят память: в браузере они лежат распакованными.
    if ((midi < 60)); then len=7; elif ((midi < 78)); then len=5.5; else len=3.5; fi
    ffmpeg -nostdin -v error -y -i "$tmp/$layer/package/audio/${name}v$layer.ogg" \
      -af "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.001:detection=peak,atrim=end=$len,afade=t=out:st=0:d=$len:curve=qsin" \
      -map_metadata -1 -ar 44100 -c:a libmp3lame -q:a 5 "$out/$layer/$midi.mp3"
  done
done
