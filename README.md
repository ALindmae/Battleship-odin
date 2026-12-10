# Battleship

My implementation of the classic Battleship game, built as part of The Odin Project's JavaScript curriculum.

![Battle view](./screenshots/battle.png)

## How to play

Both players have a 10x10 grid representing the sea, and each hides a fleet of ships on it. Players take turns selecting a square on the enemy grid. A ship is hit or missed, and the first player to sink every enemy ship wins.

## Features

- **Single player** against the computer, or **multiplayer** against a friend on the same device.
- **Configuration menu** where you enter your name and choose the game mode.
- **Ship placement** by dragging ships from the tray onto the grid, dragging already placed ships to move them, or clicking "Randomize" to place the whole fleet at once. Ships can be rotated between horizontal and vertical.
- **Battle view** where each attack is rendered as a hit or a miss, and the grids lock once the game is over.
- **Pass-device screen** between turns in multiplayer, so players don't see each other's ships.
- **Game over** screen announcing the winner, with options to restart or start a new game.

## Getting started

Requires [Node.js](https://nodejs.org/).

```bash
git clone [repository-url]
cd [project-folder]
npm install
npm run [dev-script-name]
```

Then open the local address printed in the terminal.

To run the unit tests:

```bash
npm test
```

## Built with

- HTML5, CSS3, JavaScript (ES modules)
- Webpack
- Jest and Babel (unit tests for the Ship, Gameboard and Player classes)

## Project structure

- `src/ship.js`, `src/gameboard.js`, `src/player.js`: game logic with no DOM code, covered by tests.
- `src/game.js`: game flow (phases, turns, win condition). It never touches the DOM directly.
- `src/dom.js`: rendering and event handling. It translates user input into plain data for `game.js`.
- `tests/`: Jest tests for the game logic.

## What I learned

- **Drag and drop:** my first time building it, using pointer events and a ghost element that follows the pointer.
- **Separation of concerns:** keeping the model, game flow and DOM layers apart, and structuring files and modules as the project grew.
- **State machines:** a transition-table state machine drives the menu steps, and the game flow uses a phase-based approach (placement, handoff, battle, over).
- **Testing:** writing tests against the public interface of the classes.

## AI usage

I used AI as a sounding board when choosing between design options, and to explain new concepts such as state machines and file organization. The code itself was written by me.

## Known limitations

- Designed for desktop screens with a mouse. Not completely built for all input modalities and the layout is only minimally responsive.
- The UI is intentionally simple, since the focus was on building the game features.
- The computer opponent attacks random squares that haven't been hit yet. It doesn't target squares next to a previous hit.

## Possible improvements

- Smarter computer attacks (try adjacent squares after a hit).
- A more polished, responsive UI.

## Screenshots

![Menu view](./screenshots/menu.png)
![Placement screen](./screenshots/placement.png)
![Battle view](./screenshots/battle.png)
