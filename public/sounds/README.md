# Drop-In Audio Overrides (`public/sounds/`)

Lege hier optionale Audio-Dateien ab, um einzelne Web-Audio-Synth-Fallbacks nahtlos zu überschreiben:

- Dateiname: `<audioKey>.mp3`, `<audioKey>.ogg` oder `<audioKey>.wav`
- Beispiele: `combat_music.mp3`, `possession_uplink.wav`, `railgun.ogg`
- Fallback-Kette: `spezifische Datei -> Kategorie-Datei -> prozeduraler Web-Audio-Synth`
- Dev-Server: `vite.config.js` scannt diesen Ordner automatisch live bei jedem `/sounds/manifest.json`-Abruf (`Reload sounds`).
- Produktions-Build: `manifest.json` wird beim `npm run build` automatisch erzeugt.
