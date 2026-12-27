# Панелька · Game design document

[Play at /panelka-game](https://martib.app/panelka-game) · Single player · Russian interface · Silent

## Design intent

Build a familiar apartment block, then see how the same courtyard feels when the lights come on. A player can explore freely or satisfy three short architectural briefs. A useful first experiment is to save the daytime building, switch to night, turn on the rain and compare the two views.

[Valery Gorbunov’s Reel](https://www.instagram.com/reel/Dhb_aJfKMWy/) demonstrates a building generator. Its controls include floor spacing, height, entrances, building types, finishes, shops, wear, an open doorway, wet ground, lit windows and variant comparison. The three challenges and hints are original gameplay additions. The browser draws a stylized, fixed-angle scene using Canvas 2D. It has no walkable interiors, parallax rooms or engineering simulation. The series names evoke familiar silhouettes. They do not guarantee architectural accuracy.

## Core loop

1. Start in free build with an editable draft B. Choose a tab and change a parameter. The readout and scene follow the input without an apply step.
2. Inspect the change by moving the camera. Save a favorite configuration as A, continue editing B and toggle between them at the same viewpoint.
3. Optionally select **Задания**, match the brief and press **Проверить**. A failed check names the first unmet condition. Correct it and retry without losing work. There is no timer, currency, score or retry limit.
4. Complete three briefs to return to free build with the finished design. Reopen **Задания** for another run or reset the entire session.

## Building rules

| Tab | Choices | Initial state |
| --- | --- | --- |
| Дом | Series 1-464, 121 or П-44, 2–25 floors, 1–10 entrances, floor spacing 0–200 cm | 1-464, 7 floors, 3 entrances, 0 cm |
| Фасад | One of 15 finishes, optional shop and wear, one open entrance by number or 0 for all closed | Ivory, no shop, wear on, all closed |
| Двор | Night and rain independently on or off, window lighting 0–100% | Dry daytime, 55% |

Reducing the entrance count clamps the selected door to the new maximum. Increasing it again leaves the current door selected. Lighting uses a stable threshold per window. Daylight mutes the effect, and a small building can show a different fraction than the slider indicates. Checks read the configured percentage.

**Случайный дом** replaces B within the allowed ranges, always with zero spacing and lighting in steps of five percentage points. It preserves A and challenge progress.

## Progression and verification order

Only the listed fields matter. The order below also determines which hint appears first. Success advances one stage per press and retains all building settings. Hiding the challenge panel preserves the current stage and returns to B.

| Stage | Requirements in order | Skill |
| --- | --- | --- |
| 1 | Exactly 5 floors, exactly 3 entrances, shop enabled | Combine geometry and a façade detail |
| 2 | Exactly 9 floors, night on, rain on, lighting at least 65% | Set the mood and satisfy a threshold |
| 3 | Exactly 12 floors, spacing 0 cm, wear off, exactly 4 entrances, door 4 open | Coordinate dependent controls |

The last success announces **Все три задания выполнены!**, hides the brief, returns focus to **Задания** and resets the next stage to 1. Feedback appears in the status region for three seconds.

## State and controls

- **Сохранить A** copies B into one in-memory slot, replacing any previous A. **Сравнить A/B** is disabled until the first save. Viewing A locks editing, randomization, saving and checking. Toggle back to resume B without losing changes.
- Drag the scene with a pointer or a finger. Use the wheel, pinch or camera buttons to zoom between 0.7× and 5×. With the canvas focused, arrows pan, plus or minus zoom and Home restores framing. Camera reset preserves both builds and progress.
- Use Tab to move between controls, arrows to adjust ranges and Space to toggle options. The full reset restores the initial house, camera and Дом tab, clears A and exits challenges. Reloading also discards session state. There is no backend or durable save.

## QA acceptance scenarios

These are test cases. Record actual browser, viewport, device or emulation, screenshots and failures separately.

| Scenario | Expected result |
| --- | --- |
| Open the exact route directly, then reload locally and after deployment | Scene and controls load without failed resources or uncaught errors. Existing /game and /game-v2 remain unchanged. |
| Try 2 floors with 1 entrance, then 25 floors with 10 entrances and 200 cm spacing | Readouts match input. Restoring the camera frames each building. |
| Open door 10, reduce entrances to 2, then increase to 4 | Door 2 stays selected. Selecting 0 closes it. |
| Save A, randomize B, compare twice, overwrite A | A is read-only. B survives comparison. The next comparison shows the replacement snapshot. |
| Check defaults, solve stage 1, hide and reopen challenges | First hint requests 5 floors. Reopening resumes stage 2. |
| At stage 2 set 9 floors, night, rain and 64%, then 65% | First check stays on stage 2. Second advances to stage 3. |
| Meet stage 3 except for a 1 cm gap, then close the gap and check again | First check requests zero spacing. Second ends the run. Reopening shows stage 1 with the finished house. |
| Reset twice while comparing during a challenge | Initial settings, camera and tab return. Comparison is unavailable. A single input still produces a single change. |
| Use touch in WebKit at 375 × 667 and 390 × 844, rotate, interrupt a drag and resume | Controls stay reachable. Settings survive rotation. Pan and zoom respond without stuck movement. Record physical iPhone testing separately. |
| Complete the run with mouse and then keyboard at desktop width | Visible focus, named controls and usable ranges throughout. Status messages announce outcomes. |

## Repeat the automated checks

With Python Playwright, Pillow and the Chromium and WebKit browsers installed, run the following against a running Next.js server. Replace the URL to test production. The last argument can optionally list profiles such as `desktop iphone13`.

```sh
python tests/panelka-game.py http://localhost:3000/panelka-game /tmp/panelka-shots
```
