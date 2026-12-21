# Main Menu audio provenance

All files in this directory were created specifically for **NIGHT SHIFT: LAST STOP**
during M1.7.1. They are original procedural synthesis, not samples, recordings,
or derivatives of third-party game/movie audio.

Generator: `scripts/generate_menu_audio.py` (Python standard library only).

| File | Contents | Source | License |
| --- | --- | --- | --- |
| `menu-ambience.wav` | Night wind, distant transformer hum, fluorescent buzz, isolated metallic creaks | Original procedural synthesis | CC0 1.0 / public-domain dedication |
| `menu-music.wav` | Dark ambient drone, slow detuned tones, sparse minimal notes | Original procedural synthesis | CC0 1.0 / public-domain dedication |
| `ui-hover.wav` | Quiet menu hover tick | Original procedural synthesis | CC0 1.0 / public-domain dedication |
| `ui-select.wav` | Menu selection click | Original procedural synthesis | CC0 1.0 / public-domain dedication |
| `menu-start.wav` | Start Game transition sweep | Original procedural synthesis | CC0 1.0 / public-domain dedication |

No external assets, field recordings, sound libraries, copyrighted soundtracks,
or third-party samples were used. The generated WAV files may be redistributed
with the game without attribution; attribution is provided here for provenance.

To regenerate the exact files from the repository root:

```bash
python3 scripts/generate_menu_audio.py
```

The generator uses a fixed seed and deterministic math, so output is reproducible.
