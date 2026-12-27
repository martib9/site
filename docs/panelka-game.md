# Panelka · Game design document

[Play at /panelka-game](https://martib.app/panelka-game) · Single player · Russian interface · Silent

## Design intent

Build a familiar apartment block, then see how the same courtyard feels when the lights come on. A player can explore freely or satisfy three short architectural briefs. A useful first experiment is to save the daytime building, switch to night, turn on the rain and compare the two views.

[Valery Gorbunov’s Reel](https://www.instagram.com/reel/Dhb_aJfKMWy/) inspired the building controls. The 3D edition keeps the Russian interface, comparison workflow and three original briefs from the [first release](https://github.com/martib9/site/commit/4934833ed77a71b144402acab6a00d2f653180b8). A player can circle the building, look into lit rooms and watch cars pass the entrances. The intended atmosphere combines cool concrete, weathered finishes and pools of warm light. Rooms are visible from outside. The game has no walking mode or structural simulation.

## Core loop

1. Start in free build with an editable draft B. Choose a tab and change a parameter. The readout and scene follow the input without an apply step.
2. Inspect the change by moving the camera. Save a favorite configuration as A, continue editing B and toggle between them with the same camera controls.
3. Optionally select **Задания**, match the brief and press **Проверить**. A failed check names the first unmet condition. Correct it and retry without losing work. There is no timer, currency, score or retry limit.
4. Complete three briefs to return to free build with the finished design. Reopen **Задания** for another run or reset the entire session.

## Building rules

| Tab | Choices | Initial state |
| --- | --- | --- |
| Дом | 10 series, 2–25 floors, 1–10 entrances, storey height 250–400 cm in 5 cm steps | 1-464, 7 floors, 3 entrances, 300 cm |
| Фасад | One of 15 finishes, optional shop and wear, one open entrance by number or 0 for all closed | Ivory, no shop, wear on, all closed |
| Двор | Summer or autumn, night and rain independently on or off, window lighting 0–100%, graphics quality | Autumn, dry daytime, 55%, automatic quality |

### Storey height

**Высота этажа** sets the vertical scale of each complete storey. At 300 cm the seventh storey starts 18 m above the base of the first. At 400 cm it starts 24 m above that base. Walls, openings and interior details scale together, with adjoining storeys sharing a boundary. Width, entrance count and street scale stay fixed.

| Seven floors | At 250 cm | At 400 cm |
| --- | ---: | ---: |
| Height of the occupied floors, excluding roof and plinth | 17.5 m | 28 m |
| Base of third floor above first | 5 m | 8 m |
| Empty space inserted between storeys | 0 | 0 |

For a visual comparison, save the 250 cm version as A, move only the height slider to 400 cm and compare from the same angle. The building should look taller relative to the cars. Inspect a corner and a window stack for continuous walls.

### Series guide

The names indicate architectural influences. The adjustable combinations are interpretations of apartment blocks. Exact historical plans are outside the scope of the game.

| Series | Identifying geometry |
| --- | --- |
| 1-464 | Slim slab with projecting balconies |
| 121 | Long glazed loggias |
| П-44 | Stacks projecting at the corners |
| II-68 | Deep inset galleries |
| 1-515 | Pitched roof and paired balconies |
| П-3 | Two projecting bays |
| КОПЭ | Stepped plan and paired cores |
| II-49 | Offset stacks and horizontal bands |
| П-46 | Recessed central stairwell |
| П-44Т | Angular bay windows and hipped roof |

### Linked controls

Reducing the entrance count clamps the selected door to the new maximum. Increasing it again leaves the current door selected. Lighting uses a stable threshold per window. Daylight mutes the effect, and a small building can show a different fraction than the slider indicates. Checks read the configured percentage.

**Случайный дом** replaces B within the allowed ranges, with a random series, storey height and lighting in steps of five percentage points. It preserves A and challenge progress.

## Progression and verification order

Only the listed fields matter. The order below also determines which hint appears first. Success advances one stage per press and retains all building settings. Hiding the challenge panel preserves the current stage and returns to B.

| Stage | Requirements in order | Skill |
| --- | --- | --- |
| 1 | Exactly 5 floors, exactly 3 entrances, shop enabled | Combine geometry and a façade detail |
| 2 | Exactly 9 floors, night on, rain on, lighting at least 65% | Set the mood and satisfy a threshold |
| 3 | Exactly 12 floors, storey height 300 cm, wear off, exactly 4 entrances, door 4 open | Coordinate dependent controls |

The last success announces **Все три задания выполнены!**, hides the brief, returns focus to **Задания** and resets the next stage to 1. Feedback appears in the status region for three seconds.

## State and controls

- **Сохранить A** copies B into one in-memory slot, replacing any previous A. **Сравнить A/B** is disabled until the first save. Viewing A locks editing, randomization, saving and checking. Toggle back to resume B without losing changes.
- Drag with one finger or the left mouse button to orbit. Drag with two fingers or the right button to pan. Pinch, scroll or use the camera buttons to zoom. Double-click a detail to focus on it. The question mark shows gesture hints. With the canvas focused, arrows orbit, Shift + arrows pan, plus or minus zoom and Home restores framing. Camera reset preserves both builds and progress.
- Use Tab to move between controls, arrows to adjust ranges and Space to toggle options. The full reset restores the initial house, camera and Дом tab, clears A and exits challenges. Reloading also discards session state. There is no backend or durable save.

## Graphics and device behavior

Choose **Двор → Графика** for automatic, economy, balanced or high quality. This session preference remains available when viewing A and survives randomization and building resets. Use economy mode on a phone if camera motion feels uneven. Check the same building in dry daylight and on a rainy night when profiling. Record the browser, viewport, rendering tier and frame rate together. A desktop WebKit test with iPhone dimensions checks layout and interaction. A physical phone is needed for battery and thermal measurements.

Reflections, contact shading and room lighting are WebGL approximations. The design has no hardware ray tracing requirement. If WebGL is unavailable, the 2D fallback keeps the first three series, pan and zoom, height adjustments and all three briefs. The graphics selector and orbit controls apply only to the 3D version.

## Neighbourhood and courtyard

The 3D district has 194 neighbouring apartment blocks. Twelve flank the street and 182 form rows of slabs and perpendicular wings on either side. Neighbours use repeated facade textures, roof structures and separate lit window masks. The renderer omits blocks behind the camera or in the way of the selected building. A block can disappear or return when an orbit crosses that boundary. The 2D fallback retains the earlier streetscape.

| Detail | Where to look | Rendering approach |
| --- | --- | --- |
| Ceramic mosaics | Orbit to either end wall for a tiled sunburst above the house number. | One generated tile pattern is shared by the two ends. |
| Play area | Across the road are a climbing arch, two swings, a tyre-edged sandpit and benches. | Repeated steel tubes, boards and tyres share three geometry batches. |
| Trolleybus lines | Four wires sag between poles over the street. Insulators connect them to the cross wires. | Economical mode uses six segments per span. Lines fade at a distance. |
| Seasonal planting | Select **Двор → Время года** and switch between **Осень** and **Лето**. A/B stores each season. | Autumn adds a batch of leaf patches under the trees. Summer skips this pass. |
| Pigeons | Watch the flock lift from the roof and circle the courtyard. | Two batches animate the bodies and wings of 17 birds, reduced to nine on economy. |

## QA acceptance scenarios

These are test cases. Record actual browser, viewport, device or emulation, screenshots and failures separately.

| Scenario | Expected result |
| --- | --- |
| Open the exact route directly, then reload locally and after deployment | Scene and controls load without failed resources or uncaught errors. Existing /game and /game-v2 remain unchanged. |
| Try 2 floors with 1 entrance, then 25 floors with 10 entrances and 400 cm storey height | Readouts match input. Restoring the camera frames each building. |
| Save autumn, select summer, compare and switch back | Orange foliage and leaf patches return in A. Green trees remain in B. |
| Orbit past both end walls, then look down across the street | Both mosaics, overhead wires and playground are visible. The main block stays in view as nearer buildings drop out. |
| Switch through all ten series with the same finish and angle | Roof, balcony layout or footprint changes match the guide. |
| Compare the two height examples above from the front and at an angle | The storeys stretch continuously with no exposed sky between them. |
| Follow a car from the side in successive frames | Wheel spokes turn as the car moves. The two lanes carry traffic in opposite directions. |
| Change graphics quality while viewing A, then return to B and reset | The chosen quality survives. The active design follows the A/B and reset controls. |
| Open without WebGL | The 2D view opens with three series, pan and zoom instructions, and no graphics selector. |
| Open door 10, reduce entrances to 2, then increase to 4 | Door 2 stays selected. Selecting 0 closes it. |
| Save A, randomize B, compare twice, overwrite A | A is read-only. B survives comparison. The next comparison shows the replacement snapshot. |
| Check defaults, solve stage 1, hide and reopen challenges | First hint requests 5 floors. Reopening resumes stage 2. |
| At stage 2 set 9 floors, night, rain and 64%, then 65% | First check stays on stage 2. Second advances to stage 3. |
| Meet stage 3 except for a 305 cm storey, then change to 300 cm and check again | First check requests 300 cm. Second ends the run. Reopening shows stage 1 with the finished house. |
| Reset twice while comparing during a challenge | Initial settings, camera and tab return. Comparison is unavailable. A single input still produces a single change. |
| Use touch in WebKit at 375 × 667 and 390 × 844, rotate, interrupt a drag and resume | Controls stay reachable. Settings survive rotation. Pan and zoom respond without stuck movement. Record physical iPhone testing separately. |
| Complete the run with mouse and then keyboard at desktop width | Visible focus, named controls and usable ranges throughout. Status messages announce outcomes. |

## Repeat the automated checks

With Python Playwright, Pillow and the Chromium and WebKit browsers installed, run the following against a running Next.js server. Replace the URL to test production. The last argument can optionally list profiles such as `desktop iphone13`.

```sh
python tests/panelka-game.py http://localhost:3000/panelka-game /tmp/panelka-shots
```

## Rendering and profiling

The game serves a local ES module bundling Three.js 0.180.0 and its Reflector addon, with the upstream license in `three-LICENSE.txt`. To reproduce the bundle in an isolated npm directory, install `three@0.180.0` and `esbuild`, put the following exports in vendor.js and run `npx esbuild vendor.js --bundle --minify --format=esm --outfile=three.js`.

```js
export * from 'three';
export { Reflector } from 'three/addons/objects/Reflector.js';
```

Open `/panelka-game?profile` and inspect the canvas's `data-profile` JSON for the rolling frame rate, draw calls, triangle count, textures, active tier, building dimensions, camera position parameters and first vehicle's position and wheel angle. These diagnostics stay in the browser. Economy targets 30 FPS with a one-megapixel budget and contact shading. Balanced and high add shadow maps and, on supported devices in rain, a reduced-resolution reflected view of the road surroundings. The corresponding reflection targets are 384 and 768 pixels square. Auto chooses economy for touch-first or narrow displays and high otherwise. Interior mapping projects eight original furnished room designs onto virtual walls behind the glass.

The browser test checks the three missions, height comparison, quality preference, wheel angle against travel distance, touch pointer sequences, mobile rotation and 2D fallback. Pass `PANELKA_BROWSER=chrome` to select an installed Chrome browser for desktop GPU testing.
