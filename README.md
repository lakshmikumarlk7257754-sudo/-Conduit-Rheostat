# Conduit Rheostat

Conduit Rheostat is a top-down survival game set inside a futuristic industrial substation. Navigate the relay trenches, tune plasma-conduit rheostats, and defend the power grid from moving hazards.

## Project objectives

- Build a self-contained browser game using HTML, CSS, JavaScript, and the HTML5 Canvas.
- Combine player navigation, resistance controls, conveyor speed management, and collision avoidance.
- Add a beginner level and an advanced level with rotating spotlight visibility and timed electrical surges.
- Provide clear objectives, feedback, and restart/progression flows.

## Technologies

- HTML5 and Canvas
- CSS3
- Vanilla JavaScript
- `requestAnimationFrame()` for the game loop
- Browser `localStorage` for Level 2 unlock progress

There are no package dependencies, build tools, or external assets required.

## Gameplay

Move around the substation while avoiding moving surges and environmental obstacles. Rheostats change conveyor speed: higher resistance slows the belts, while lower resistance speeds them up. Match each rheostat to its marked target to stabilize its linked electrical field.

You start each run with three integrity points. Losing all three ends the run. Survive the level's objective to win. If you lose or win, use **Restart Level** to begin that level again without reloading the page. Restarting resets the run but does not remove a previously saved Level 2 unlock.

### Level 1 - First Current

A beginner-friendly introduction to rheostat tuning, conveyor movement, moving hazards, and collision avoidance. Survive for **60 seconds** to unlock Level 2. The spotlight and timed electrical surges are disabled.

### Level 2 - Overload

An advanced challenge with faster conveyors and hazards, a rotating surveillance spotlight, restricted visibility, and timed electrical surges. Survive for **90 seconds** to complete the level. The Level 2 unlock is saved in the current browser profile.

## Controls

| Action | Control |
| --- | --- |
| Move | `W`, `A`, `S`, `D` or the arrow keys |
| Fire in the direction you are facing | `Space` |
| Operate the nearest control when in range | `E` |
| Activate a control panel and adjust its linked rheostat | Click the panel |
| Adjust a rheostat directly | Click and drag its dial |

## Run the game

### Open the file

Open `index.html` in a modern desktop browser.

### Serve it locally

From the project directory, start Python's built-in static server:

```powershell
py -m http.server 8000
```

Then open <http://localhost:8000> in your browser. Python is only needed for this optional serving method; the game itself has no Python dependency. Use the same browser and origin to retain the Level 2 unlock.

## Project files

```text
.
|-- .gitattributes  Repository text-file settings
|-- index.html      Game structure and interface
|-- style.css       Visual theme and responsive layout
|-- game.js         Game state, mechanics, and Canvas rendering
`-- README.md       Project and gameplay documentation
```
