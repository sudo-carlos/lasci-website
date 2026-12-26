# Original Nereida chiptune soundtrack

All music is composed and synthesized in fluid-rpg-music.js. No third-party recordings, melodies, audio samples, soundfonts, or external music services are used. Thirteen original stereo loops (one for the station map/menu and twelve for the chapters), 32–50 s each, are rendered on demand using Web Audio. A quiet, consistent normalized level retains headroom for optional original discovery sounds. Audio is disabled by default, activated by an explicit gesture, and suspended for hidden documents. Only two rendered tracks are cached.

| Scene | Composition | BPM |
|---|---|---:|
| Menu | Harbor lights | 88 |
| 1 Pressure | Pressure gate | 90 |
| 2 Buoyancy | Floating lanterns | 102 |
| 3 Venturi | The narrowing | 106 |
| 4 Reynolds | Transition corridor | 116 |
| 5 Pipe losses | Along the conduit | 84 |
| 6 Pump | Power returns | 112 |
| 7 Wake | Alternating eddies | 100 |
| 8 Settling | Slow settling | 77 |
| 9 Erosion | A grain of sand | 104 |
| 10 Two phase | Between phases | 108 |
| 11 Porous | Paths through stone | 82 |
| 12 CFD | The last calculation | 120 |

The automated browser audio audit renders all 13 scores using OfflineAudioContext, confirms distinct waveforms, peak below 0.48, RMS around 0.060, and smooth loop endpoints. On actual game page: enabling sound started menu audio; entering chapter 1 started its replacement loop; mute stopped playback. No protected audio is required.

For local QA, copy render-audit.html to the site root as __qa_music.html and use localhost; remove the generated file after testing. No audio starts automatically.
