# Panelka · Architectural builder and district walks

[Open Panelka](https://martib.app/panelka-game) · Single player · Russian interface · Optional service sirens

## Design intent

Build a house, then see how it fits into the neighbourhood from street level. Try a different façade, walk from the entrance to the station or compare the courtyard in summer and winter. Every design is editable. There are no assigned buildings, scores or completion criteria.

[Valery Gorbunov’s Reel](https://www.instagram.com/reel/Dhb_aJfKMWy/) inspired the original generator controls. The 3D builder keeps the comparison workflow from the [first release](https://github.com/martib9/site/commit/4934833ed77a71b144402acab6a00d2f653180b8). The player can orbit the building, observe rooms from outside and explore the streets as a resident.

## First visit

The opening screen has two entry points. **Строить** opens the builder. **Гулять** opens the resident picker directly. Choose a district, select a resident and press **На улицу** to start a walk. Each district includes a sample home with three entrances, a shop and the middle door open.

| District | First view | Sample home |
| --- | --- | --- |
| Спальник | Flower shop and residential street, just before sunset at 19:10 | Seven-storey 1-464 |
| ЦАО | Красные Ворота metro entrance on an autumn afternoon | Five-storey pre-revolutionary apartment house |
| Мажор | Illuminated office towers above the ring road at night | Sixteen-storey glass tower |
| заМКАДышь | Snowy approach to the suburban rail platform | Fourteen-storey II-49 |

1. Choose **Строить** to create a home.
2. Browse the fourteen building types. Rotate a miniature to inspect the roof, silhouette and façade, then confirm the selection.
3. Choose one of four neighbourhoods. The selected building appears in that district.
4. Edit the building, adjust its surroundings and inspect the scene from any angle. Use **Дома** to explore another type or select the location name to reopen the district list. **Назад** or Escape backs out without applying the preview.
5. Save a version as A, edit the draft B and compare them. Try saving a summer scene, choosing winter and turning on snow before switching back to A.

## Walking through a district

Press **Гулять** alongside the editor camera controls to explore the current design. The resident picker keeps the district of the displayed version, including a read-only A. Choose one of two adult residents. Each portrait comes from the corresponding 3D model. Their everyday clothes change with the season, including heavier coats, hats and collars in winter.

The camera follows from behind. Drag to look around without moving. Movement follows the current view, so pressing forward after a turn takes the resident down the new street. The camera moves closer when a wall blocks its view and eases back out in open space. Walk along pavements, across courtyards, into parks and up the platform steps. Buildings are solid. Open doors, visible interiors, cars and trains are scenery. The walk has no missions, combat or driving controls.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD, the same physical keys on a Russian keyboard (ЦФЫВ), or arrows | Drag the left joystick. A small deflection slows the walk. |
| Look around | Drag the view. Q and E also turn the camera. | Swipe on the scene while using the joystick. |
| Run | Hold Shift or toggle **Бег** | Tap **Бег** again to return to walking. |
| Adjust following distance | Mouse wheel | Pinch on the scene |
| Return to the starting point | Click the small map | Tap the small map |
| Show controls | Question mark | Question mark |
| Change time or weather | Click the district and time | Tap the district and time |
| End the walk | **Назад** or Escape | **Назад** |

The small map rotates with the camera. The orange arrow shows the resident's orientation. An opening walk uses a pin for the starting point. A walk from the editor uses a house. The distance indicator shows straight-line metres. A red M marks the metro in the first three districts. The outer district uses a blue train symbol. The map is a local guide to the adapted neighbourhood, with simplified paths and footprints. It does not provide turn-by-turn directions.

The walk starts with a copy of the current time, weather and clock playback settings. The clock panel lets the player set a time, play or pause, select a season, toggle rain or snow and run the seasonal cycle. Escape closes this panel first. Changes during a walk last only until exit. **Назад** returns to the opening screen or the builder, preserving the selected editor tab, both designs and their weather settings.

## Neighbourhoods

| Name | Architectural direction |
| --- | --- |
| СПАЛЬНИК · Sleeper | Residential slabs surrounding a shared playground, trees, paths and local amenities. |
| ЦАО · TSAO | Central Moscow, with pre-revolutionary apartment houses near the Kremlin and Bolshoi Theatre. |
| МАЖОР | Contemporary towers and the Moscow City skyline near the Third Ring Road. |
| заМКАДышь | Developments beyond the Moscow Ring Road, with more open land between groups of buildings. |

The first district choice sets the initial atmosphere. Sleeper opens in summer, TSAO in autumn, Moscow City on a summer night and the outer district in falling snow. Reopening the location picker keeps the building settings. Saving A captures its district and weather.

## Building rules

Catalogue choices load representative starting dimensions. For example, **Доходный дом** opens at five floors and two entrances, while **Сталинка** opens at eight floors and three entrances. Both use a 350 cm storey height. The table shows the defaults after a reset.

| Tab | Choices | Initial state |
| --- | --- | --- |
| Дом | 14 types, 2–25 floors, 1–10 entrances, storey height 250–400 cm in 5 cm steps | 1-464, 7 floors, 3 entrances, 300 cm |
| Фасад | One of 15 finishes, optional shop and wear, one open entrance by number or 0 for all closed | Ivory, no shop, wear on, all closed |
| Двор | All four seasons, manual or running clock, night and precipitation, optional automatic weather, window lighting 0–100%, graphics quality | Autumn, dry daytime, 55%, automatic quality |

### Storey height

**Высота этажа** sets the vertical scale of each complete storey. At 300 cm the seventh storey starts 18 m above the base of the first. At 400 cm it starts 24 m above that base. Walls, openings and interior details scale together, with adjoining storeys sharing a boundary. Width, entrance count and street scale stay fixed.

| Seven floors | At 250 cm | At 400 cm |
| --- | ---: | ---: |
| Height of the occupied floors, excluding roof and plinth | 17.5 m | 28 m |
| Base of third floor above first | 5 m | 8 m |
| Empty space inserted between storeys | 0 | 0 |

For a visual comparison, save the 250 cm version as A, move only the height slider to 400 cm and compare from the same angle. The building should look taller relative to the cars. Inspect a corner and a window stack for continuous walls.

### Building guide

The models interpret the distinguishing features of each period or series. Their adjustable dimensions may differ from historical floor plans.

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
| Стеклянная башня | Modern high-rise with glazed bays |
| Террасный дом | Contemporary stepped terraces |
| Доходный дом | Pre-revolutionary apartment house with decorative trim |
| Сталинка | Monumental masonry façade with classical detailing |

### Linked controls

Reducing the entrance count clamps the selected door to the new maximum. Increasing it again leaves the current door selected. Lighting uses a stable threshold per window. Daylight mutes the effect, and a small building can show a different fraction than the slider indicates.

**Случайный дом** replaces B within the allowed ranges, with a random series, storey height and lighting in steps of five percentage points. It preserves A.

## State and controls

- **Сохранить A** copies B into one in-memory slot, replacing any previous A. **Сравнить A/B** is disabled until the first save. Viewing A locks editing, randomization and saving. Toggle back to resume B without losing changes.
- Drag with one finger or the left mouse button to orbit. Drag with two fingers or the right button to pan. Pinch, scroll or use the camera buttons to zoom. Double-click a detail to focus on it. The question mark shows gesture hints. With the canvas focused, arrows orbit, Shift + arrows pan, plus or minus zoom and Home restores framing. Camera reset preserves both designs.
- Use Tab to move between controls, arrows to adjust ranges and Space to toggle options. The full reset restores the standard seven-storey block in autumn in СПАЛЬНИК, resets the camera and Дом tab, clears A and keeps the editor open. Reloading also discards session state. There is no backend or durable save.

## Graphics and device behavior

Choose **Двор → Графика** for automatic, economy, balanced or high quality. This session preference remains available when viewing A and survives randomization and building resets. Use economy mode on a phone if camera motion feels uneven. Check the same building in dry daylight and on a rainy night when profiling. Record the browser, viewport, rendering tier and frame rate together. A desktop WebKit test with iPhone dimensions checks layout and interaction. A physical phone is needed for battery and thermal measurements.

Reflections, contact shading and room lighting are WebGL approximations. The design has no hardware ray tracing requirement. If WebGL is unavailable, the 2D fallback opens in Sleeper with the first three series, pan and zoom, and height adjustments. The graphics selector, orbit controls and walks apply only to the 3D version.

## Streets and courtyards

### Moscow map and street layout

The [district atlas](https://martib.app/panelka-game/map-data.html) shows the street network and building footprints before and after the game reserves a central site for the builder. Each square spans 1,220 game metres. The street bearings rotate the view and the horizontal scale varies by location. This is a compressed architectural interpretation. It excludes tunnels, some pedestrian paths, minor structures and incomplete outlines. Buildings at the edges follow simplified contours. Heights without tagged levels are estimates. Nearby landmarks and the editable courtyard use original models.

| District | Featured streets | What to look for |
| --- | --- | --- |
| Sleeper | Elninskaya and Yartsevskaya | A low Molodyozhnaya pavilion, hockey rink and garages. A shopper holds a door, cars slow at humps and an ambulance stops near an entrance. Repaired seams and the reflected pharmacy cross stand out after rain. |
| Centre | Mokhovaya, Okhotny Ryad and the Kremlin approaches | The entrance marked Охотный Ряд borrows its recessed arches from Krasnye Vorota. Lanterns and a backlit café face a passage. Stucco wears away at ground level. Visitors leave the Bolshoi for taxis as a police patrol and a delivery van pass. |
| Moscow City | Presnenskaya and Taras Shevchenko embankments | Delovoy Tsentr, a glazed footbridge, rippling signs, gently distorted glass and wash marks. Watch the office crossing change, a taxi enter its bay and a gap open for a response car. |
| Krasnogorsk | Pavshinsky and Krasnogorsky boulevards | Pine trees, protective film and muddy entrances, a red station clock, kiosk and rail platform. Two train carriages stop and passengers leave for the bus. A plough clears tracks in the snow. |

The foreground street covers 540 m. At either end a connector joins the mapped road network. The raised deck descends via two 80 m ramps. Short service drives can end in a turning area. Vehicles use bounded routes on the foreground street and viaduct. Residents can walk on mapped roads within 510 m of the origin on each axis. The generator connects each district’s surface streets, reroutes the central avenue around the Kremlin walls and checks that roads clear building plots and cross water on bridges. The Kremlin perimeter and domes are schematic additions where the extract lacks geometry. The [Moscow Kremlin Museums](https://kreml.ru/en/museums/ansambl-kolokolni-ivan-velikii/o-muzee-9) describe the triangular ensemble. Station references include [Krasnye Vorota](https://news.metro.ru/f17.html), [Delovoy Tsentr](https://news.metro.ru/f89.html) and [Molodyozhnaya](https://metro.mwmoskva.ru/arbatsko-pokrovskaya-linija/molodezhnaya/).

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), adapted under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The four downloadable map databases come from the [BBBike Moscow extract](https://download.bbbike.org/osm/bbbike/Moscow/) dated 26 December 2026. Each includes the source and adjusted layers. Install osmium 4.4.0 and shapely 2.0.7 in a Python environment, then run `python scripts/panelka-maps.py Moscow.osm.pbf /tmp/panelka-maps`. The generator checks the named streets and the road connections. Review changes in the atlas before replacing map0.js through map3.js. A later source snapshot will yield a different network.

### Time, weather and sound

In **Двор**, drag the clock to choose a time or use play and pause. A full day takes about four minutes. Automatic weather advances one season every six game hours, with precipitation at the start of each season. Editing time, night, rain or season turns off automatic changes. The builder clock stops while comparing A, on selection screens, during a walk and in a hidden tab. The separate walk clock also pauses in a hidden tab. The time slider controls daylight, occupancy and business hours. People and cars continue moving when the clock is paused.

Home lights follow supper and bedtime, the theatre façade warms for evening crowds and office lights go out floor by floor. The train pauses service between 01:00 and 05:00. Wetness, cloud cover, tree motion, thaw and roof snow respond over time. Spring exposes muddy paths and old leaves. The sliders icon opens sound and flash preferences. Sirens require opt-in and use a local Web Audio oscillator. Reduced flashes follow the device motion preference initially. Both settings remain independent of A/B.

### Rendering near the courtyard

Facing rows use the editable building generator with their own architectural types, finishes and window lighting. These blocks share the room shader, balconies, wall textures and roof details of the main model. The level of detail is fixed by plot so it stays stable through a full orbit. Up to 9, 15 or 22 rectangular mapped plots receive full models in addition to the immediate neighbours. Secondary details thin out with distance. Irregular outlines and the distant skyline share batched walls and roofs.

The camera adapts its distance to stay clear of buildings during an orbit. Nearby buildings remain in the district throughout the turn. Zooming out stops at 128% of the framing distance. As the camera approaches a wall, the lens widens to keep the building visible. The 2D fallback retains the earlier streetscape.

A school and kindergarten flank the block and a shopping centre sits across the street. Follow the path behind the building to see the linear park and its benches. These places provide context and scale. The player edits only the chosen house.

Two children pass a ball while three run around the sandpit. Pedestrians walk the surrounding paths. Parked cars stay in their bays as traffic passes in both directions. Economy mode reduces the walker count from 36 to 20.

Street traffic uses four original car shapes with curved bodywork, tinted glass, separate lamps and four rotating wheels. Two of those shapes also travel on the elevated Third Ring in МАЖОР. The deck is 6.74 m above the ground. Each hub centre is 0.32 m above the deck. Economy shows 18 vehicles there and the other tiers show 30.

One original material atlas supplies precast concrete, paving stones, asphalt and worn turf. The lawn uses two scales of variation. Tapered grass blades line paths in summer and autumn. Trees combine curved foliage cutouts with tapered, textured trunks and ground shadows. Summer gusts affect the leaves and grass together.

| Detail | Where to look | Rendering approach |
| --- | --- | --- |
| Ceramic mosaics | Orbit to either end of the default slab for a tiled sunburst above the house number. | One generated tile pattern is shared by the two ends. |
| Play area | Across the road are a climbing arch, two swings, a tyre-edged sandpit and benches. | Repeated steel tubes, boards and tyres share three geometry batches. |
| Trolleybus lines | Four wires sag between poles over the street. Insulators connect them to the cross wires. | Economical mode uses six segments per span. Lines fade at a distance. |
| Seasonal planting | Select **Двор → Время года** to choose **Лето**, **Осень**, **Зима** or **Весна**. A/B stores each season. | Summer brings wind, autumn adds fallen leaves and winter enables **Снег**. Toggle snowfall independently after choosing winter. |
| Pigeons | Watch the flock lift from the roof and circle the courtyard. | Two batches animate the bodies and wings of 17 birds, reduced to nine on economy. |

## QA acceptance scenarios

These are test cases. Record actual browser, viewport, device or emulation, screenshots and failures separately.

| Scenario | Expected result |
| --- | --- |
| Open the exact route directly, then reload locally and after deployment | Scene and controls load without failed resources or uncaught errors. Existing /game and /game-v2 remain unchanged. |
| Try 2 floors with 1 entrance, then 25 floors with 10 entrances and 400 cm storey height | Readouts match input. Restoring the camera frames each building. |
| Save autumn, select summer, compare and switch back | Orange foliage and leaf patches return in A. Green trees remain in B. |
| Orbit past both end walls, then look down across the street | Both mosaics, overhead wires and playground are visible. The main block stays in view and the surrounding buildings remain in place. |
| Switch through all fourteen building types with the same finish and angle | Roof, balcony layout or footprint changes match the guide. |
| Compare the two height examples above from the front and at an angle | The storeys stretch continuously with no exposed sky between them. |
| Follow a car from the side in successive frames | Wheel spokes turn as the car moves. The two lanes carry traffic in opposite directions. |
| Change graphics quality while viewing A, then return to B and reset | The chosen quality survives. The active design follows the A/B and reset controls. |
| Open without WebGL | The 2D view opens with three series, pan and zoom instructions, and no graphics selector. |
| Open door 10, reduce entrances to 2, then increase to 4 | Door 2 stays selected. Selecting 0 closes it. |
| Save A, randomize B, compare twice, overwrite A | A is read-only. B survives comparison. The next comparison shows the replacement snapshot. |
| Start at the introduction, rotate a miniature, select a building and choose СПАЛЬНИК | The editor opens with the selected type and no task overlay. |
| Open the location list and select each district in turn | The surrounding streets and skyline change while the edited building retains its settings. |
| Reopen the catalogue and choose a different type | The new choice appears in the builder. |
| Choose winter and enable precipitation, then return to summer | Snow appears in winter, and greenery moves in the wind in summer. |
| Zoom fully in and out, then orbit around all four districts | The camera stops at a limited distance. Clearance stays positive, the building count remains constant and the skyline stays populated. |
| Reset twice while comparing | Initial settings, camera and tab return. Comparison is unavailable. A single input still produces a single change. |
| Use touch in WebKit at 375 × 667 and 390 × 844, rotate, interrupt a drag and resume | Controls stay reachable. Settings survive rotation. Pan and zoom respond without stuck movement. Record physical iPhone testing separately. |
| Use the editor with mouse and then keyboard at desktop width | Visible focus, named controls and usable ranges throughout. Status messages announce outcomes. |

### Walking acceptance scenarios

| Scenario | Expected result |
| --- | --- |
| Start **Гулять** from the opening screen in each district. Try both adults. | The camera follows the selected resident in that district. Back returns to the introduction. |
| Set nine floors, save A, set eleven floors and compare. Walk from A, then exit and return to B. | The walk uses the nine-storey design. A still has nine floors, B has eleven and the comparison control still works. |
| Move diagonally against a wall, turn the view through a full circle, then walk into open space. | The resident stays outside and slides along the clear direction. The camera shortens its distance when blocked and recovers in the open. |
| Walk, hold Shift, change direction, switch tabs and return. Repeat on touch with a cancelled pointer. | Movement and sprint stop on interruption. Releasing one touch leaves other active controls usable. |
| Walk away from the starting point, rotate the camera and press the map. | The icon follows the bearing home. The distance returns to zero and the view resets. |
| Change season, start the clock and turn on precipitation during a walk. | The resident stays in place. The scene and clothing follow the weather. Exiting restores the editor settings. |
| Rotate a phone between portrait and landscape with the weather panel open. | The exit, map, joystick, close control and run button remain reachable. |
| Load the fallback without WebGL. | Both walking entry points are hidden and the 2D builder remains usable. |

## Repeat the automated checks

With Python Playwright, Pillow and the Chromium and WebKit browsers installed, run the following against a running Next.js server. Replace the URL to test production. Append `desktop iphone13` to select those profiles or `desktop iphone13 inspect` for the introduction, catalogue and district picker only.

```sh
python tests/panelka-game.py http://localhost:3000/panelka-game /tmp/panelka-shots
```

The walk suite enters all four districts from the introduction, checks movement, camera reset and weather, returns to an A/B comparison and repeats the builder entry with WebGL disabled. Append `desktop`, `iphone13` or `touch` to select individual profiles. Desktop uses Chromium keyboard and mouse controls. The iPhone profile uses WebKit with taps and pointer drags. The touch profile uses Chromium's touch input protocol for simultaneous joystick and camera gestures, cancellation and pinch. These are emulations. Use a physical phone for thermal and sustained performance checks.

```sh
python tests/panelka-walk.py http://localhost:3000/panelka-game /tmp/panelka-walk
```

To check the exported streets against the actual walking collision code, run the navigation test. It loads the game modules from the district atlas, samples street centrelines every half metre or less and checks that the river blocks pedestrians. From the house it tests routes to the rink, the courtyard stair landing, the embankment and the station platform. It uses 45 m and 200 m houses. Moving vehicles are excluded from these static checks. Append `desktop` or `iphone13` to run a single browser profile. Set `PANELKA_BROWSER=chrome` to use installed Chrome for desktop checks.

```sh
python tests/panelka-navigation.py http://localhost:3000/panelka-game
```

Run `node tests/panelka-traffic.mjs` on Node 22.7 or later to hold a crossing for 90 seconds, then clear it. The test checks braking, vehicle clearance, tyre travel and queue release in both directions at 10, 30 and 60 updates per second in each district. The lane clock also survives a change of weather during a walk.

## Rendering and profiling

The game serves a local ES module bundling Three.js 0.180.0 and its Reflector addon, with the upstream license in `three-LICENSE.txt`. To reproduce the bundle in an isolated npm directory, install `three@0.180.0` and `esbuild`, put the following exports in vendor.js and run `npx esbuild vendor.js --bundle --minify --format=esm --outfile=three.js`.

```js
export * from 'three';
export { Reflector } from 'three/addons/objects/Reflector.js';
```

Open `/panelka-game?profile` and inspect the canvas's `data-profile` JSON for the rolling frame rate, draw calls, triangle count, textures, active tier, building dimensions, camera position parameters and first vehicle's position and wheel angle. Compare the requested distance (`distance`) with `cameraDistance` after collision avoidance. The `clearance` field measures the closest distance in metres from the camera to a building bounding box. The profile also reports district, neighbour count, pedestrians, children, parked cars, wind and snow. These diagnostics stay in the browser. Economy targets 30 FPS with a one-megapixel budget and contact shading. Balanced and high add shadow maps and sample the street in six directions once the builder settings settle. Glass and paint sample this cube map as the camera moves. It approximates the view from street level, so nearby reflections can be displaced. On supported devices the wet road and the МАЖОР river share a single planar reflection pass. The corresponding targets are 384 and 768 pixels square. Winter skips that pass. The profile reports the count of full building models outside the main site as `detailed`, street capture as `probe` and the planar pass as `reflection`. Auto chooses economy for touch-first or narrow displays and high otherwise. Interior mapping projects eight original furnished room designs onto virtual walls behind the glass.

On high quality, the renderer traces eight screen-space depth samples toward the light for close contact shadows. Rays cannot detect off-screen objects. Ordinary shadow maps, baked recesses and foundation shading remain available at lower costs. The closest eight ring-road vehicles supply moving light targets for analytical reflection rays in the tower glass. These are WebGL techniques. There is no hardware ray tracing requirement. In the profile, `raySteps` reports the depth pass, `footprints` counts mapped plots in the scene and `streets` counts source polylines. The clock, wetness, snow, services and crowd fields support motion checks.

At night, paired headlamps cast fans of ground rays from the moving vehicles. They test vehicle footprints, road edges and the walking resident. The fans light the surface and stop at occluders. They do not model bounced light. In МАЖОР on high quality, the river adds a screen-space reflection ray with up to 20 depth samples and four refinement steps. Misses retain the planar image where available. Economy uses simpler surface highlights. To inspect these effects, check `headlightRays`, `occludedRays`, `waterRays` and `reflection` while moving along the embankment at night.

The browser test checks page metadata, onboarding, building selection, all four neighbourhoods, camera limits, seasonal comparison, storey height, graphics preferences, wheel angle against travel distance, touch pointer sequences, mobile rotation and 2D fallback. The elevated-road test checks hub height, angle against travel distance and same-lane spacing on both traffic budgets. The emulated phone profile uses WebKit taps and synthetic drag and pinch sequences. Pass `PANELKA_BROWSER=chrome` to select an installed Chrome browser for desktop GPU testing.

### Walking diagnostics

In the same profile, `walking` indicates an active walk. `walkCharacter` is the portrait index (0 or 1). `walkX`, `walkY` and `walkZ` locate the resident in metres. `walkSpeed` measures horizontal metres per second. `walkDistance` accumulates actual travel since entry or the last return home. It can exceed the direct distance on the map. `walkHeading` and `walkPitch` describe the camera in radians, `walkYaw` describes the resident's facing and `walkArm` is the unobstructed following distance in metres. `walkBlocked` records a failed movement test in that frame.

The Красные ворота entrance uses an optimized copy of the supplied Meshy model with local colour, normal and surface maps. If it cannot load, the procedural entrance stays in place. The two original adult Meshy models use compressed geometry, WebP textures and sampled walk and run poses. Nearby residents share the same two rigs through instancing. Simpler articulated figures cover more distant pedestrians. The map uses the district street and water data already loaded by the scene and draws to a separate 2D canvas.
