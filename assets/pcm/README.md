# PCM Sample Sources

## VSCO 2 Community Edition Test Set

The files in `vsco-test/` are selected WAV samples from the VSCO 2 Community Edition 50-sample pack:

- Source: https://versilian-studios.com/vsco-community/
- Original archive: `50OrchestralSamples.rar`
- License: CC0 / public domain as stated by Versilian Studios for VSCO 2 CE.

Only a small test subset is included here to keep the browser groovebox lightweight while validating the PCM playback engine.

Use external PCM libraries only when the license is clear and the size stays practical for a browser project. Keep large raw libraries outside this repository unless a curated subset is selected.

## University of Iowa Piano MF Set

The files in `iowa-piano/` are a small converted subset of the University of Iowa Electronic Music Studios piano recordings:

- Source: https://theremin.music.uiowa.edu/MISpiano.html
- Original format: AIFF
- Local format: 5-second mono WAV renders for browser playback
- Usage note from the main MIS page: the recordings may be downloaded and used for any projects, without restrictions.

Only C2, C3, C4, C5, and C6 at `mf` dynamic level are included to keep the browser synth lightweight.

## Adventure Kid Waveforms

The files in `akwf/` are a small selected subset from AKWF FREE:

- Source: https://www.adventurekid.se/akrt/waveforms/adventure-kid-waveforms/
- Repository: https://github.com/KristofferKarlAxelEkstrand/AKWF-FREE
- License: CC0 / public domain as stated on the AKWF page and repository.

These are single-cycle waveforms and are looped by the synth module as oscillator PCM sources.
