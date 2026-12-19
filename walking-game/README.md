# Walking Game

An orange cube you can drive around a procedurally generated landscape (hills, lake, trees).

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move (relative to camera) |
| Shift | Sprint |
| Space | Jump |
| Mouse drag | Rotate camera |
| Touch: left half | Virtual joystick |
| Touch: right half | Drag to look, tap to jump |

```sh
npm run dev -w walking-game      # from the repo root (or `npm run dev` inside this folder)
```

In dev mode `scene`, `player`, `terrain`, `rig` and `THREE` are exposed on `window` for console debugging.

## Layout

```
index.html              page shell + HUD
src/main.ts             renderer, scene, lights, game loop
src/game/config.ts      tuning knobs (world seed/size, player speed, camera…)
src/game/terrain.ts     noise heightmap terrain (heightAt/normalAt) + instanced trees
src/game/player.ts      cube movement, gravity, jumping, ground collision
src/game/cameraRig.ts   third-person follow camera
src/game/input.ts       keyboard / mouse / touch input
public/                 static assets copied as-is (models, textures, audio)
```
