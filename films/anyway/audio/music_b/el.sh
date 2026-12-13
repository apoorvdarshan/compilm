#!/bin/zsh
# el.sh METHOD ENDPOINT BODY_JSON_FILE|- OUT_FILE [RESPONSE_HEADERS_FILE]
# Calls the ElevenLabs API. The key is read from Bitwarden at run time, kept in this process only,
# and sent only in the xi-api-key header (fed to curl on stdin, so it never shows up in ps or in a URL).
set -euo pipefail
method="$1"; ep="$2"; body="$3"; out="$4"; hdr="${5:-/dev/null}"
export BW_SESSION="${BW_SESSION:-$(security find-generic-password -a "$USER" -s bw-session -w)}"
key="$(bw get notes 642aa4e3-3285-4a52-b662-b50d015faac1)"   # Bitwarden secure note "API elevenlabs"
args=(-sS -X "$method" "https://api.elevenlabs.io$ep" -H @- -o "$out" -D "$hdr" -w '%{http_code}' --max-time 600)
if [[ "$body" != "-" ]]; then args+=(-H 'Content-Type: application/json' --data-binary "@$body"); fi
printf 'xi-api-key: %s\n' "$key" | curl "${args[@]}"
unset key
