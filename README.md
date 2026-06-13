# Marquis MPC Groovebox

Prototype for a browser-based groovebox controller with MPC Software or hardware MPC as the sound and sequencing core.

## Run

```sh
cd /mnt/c/socialmedia/webpage/marquis-mpc-groovebox
python3 -m http.server 8770
```

Open `http://127.0.0.1:8770`.

## Current Scope

- 8 vertical mixer tracks.
- Per-track play button.
- Per-track drag-and-drop field for audio or MIDI files.
- Per-track MIDI channel selector and level fader.
- Browser MIDI output selector prepared for MPC integration.

