# Kucēna kopšana (Pet Care)

Look after Cepumiņš ("Biscuit") the puppy for one in-game day (2½ minutes). Needs drop over time: mud appears, fur
gets tangled, Cepumiņš gets hungry and less happy. Care that is actually needed earns points; the best
score is kept in the browser.

| Tool | Key | What it does | Points |
| --- | --- | --- | --- |
| ✋ Glāstīt (pet) | 1 | Rub Cepumiņš to raise happiness | +1 per 4 happiness gained |
| 🦴 Barot (feed) | 2 | Tap Cepumiņš to give a treat (refused when full) | 4 + more the hungrier Cepumiņš was |
| 🧽 Mazgāt (wash) | 3 | Scrub mud spots off; leaves soap suds behind | +10 per mud spot |
| 💨 Žāvēt (dry) | 4 | Rub the suds away; Cepumiņš shakes off when dry | +5, +5 per mud spot washed |
| 🪮 Ķemmēt (brush) | 5 | Comb out tangles (only when dry) | +8 per tangle |

Every 6 seconds that all needs are at 70% or more (and Cepumiņš is dry) gives a +5 happy bonus.
Drag the background to look around; scroll or pinch to zoom.

```sh
npm run dev -w pet-care      # from the repo root
```

In dev mode `scene`, `pet`, `items`, `game` and `THREE` are on `window` (e.g. `game.timeLeft = 3` to end the day).

All in-game text is Latvian. The pet's name lives in `config.ts` as `petName` with the grammatical
cases the sentences need (`nom`, `acc`, `dat`): change all three together when renaming.

## Layout

```
src/main.ts            renderer, lights, camera controls, pointer input, loop
src/game/config.ts     tuning: day length, decay rates, spawn timers, points, colors
src/game/pet.ts        the puppy model (primitives), mood animations, surface picking
src/game/items.ts      mud, tangles and suds attached to the pet's skin
src/game/game.ts       rules: needs, what each tool does, scoring, end of day
src/game/room.ts       the room scenery
src/game/ui.ts         HUD, toolbar, floating points, thought bubble, start/end screens
src/game/audio.ts      synthesized sound effects (Web Audio, no files)
```
