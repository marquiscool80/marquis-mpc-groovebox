#!/usr/bin/env bash
set -euo pipefail

SOCKET="/tmp/marquis-cool-github-agent.sock"

if [ -S "$SOCKET" ] && SSH_AUTH_SOCK="$SOCKET" ssh-add -l >/dev/null 2>&1; then
  echo "GitHub SSH agent is already ready."
  echo "SSH_AUTH_SOCK=$SOCKET"
  exit 0
fi

rm -f "$SOCKET"
ssh-agent -a "$SOCKET" >/tmp/marquis-cool-github-agent.env
SSH_AUTH_SOCK="$SOCKET" ssh-add ~/.ssh/id_ed25519

echo "GitHub SSH agent is ready."
echo "SSH_AUTH_SOCK=$SOCKET"
