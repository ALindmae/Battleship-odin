import { Player, PLAYER_TYPES } from "./player";
import "./styles.css";
import {
  PLACEMENT_DIRECTIONS,
  BOARD_SIZE,
  FLEET,
  ATTACK_RESULTS,
} from "./gameboard";
import {
  renderGameBoard,
  bindEvents,
  renderAnnouncement,
  renderWinner,
  showScreen,
  SCREENS,
  openMenu,
  renderHandoffOverlay,
  renderPlacementBoard,
  closeHandoffOverlay,
  renderGameboardTitle,
  renderFleet,
  resetPlacementAnnouncement,
  renderPlacementError,
  renderIncompleteFleetError,
  renderRotationError,
  renderNoActiveShipError,
} from "./dom/index.js";

const players = {
  player1: null,
  player2: null,
};

const gameState = {
  turn: null,
  winner: null,
  mode: null,
  phase: null,
};

const trayDirections = {};

const SHIP_DIRECTION_DEFAULT = PLACEMENT_DIRECTIONS.vertical;

const GAME_MODES = {
  single: "single",
  multi: "multi",
};

const GAME_PHASES = {
  placement: "placement",
  handoff: "handoff",
  battle: "battle",
  resolving: "resolving",
  over: "over",
};

const HANDOFF_TEMPLATES = {
  placement: {
    message: (name) => `${name} it's time to prepare your fleet.`,
    buttonText: "Prepare fleet",
  },
  battle: {
    message: (name) => `${name} prepare to attack!`,
    buttonText: "Start turn!",
  },
};

const announcements = {
  winner(name) {
    return `Game Over! ${name} won!`;
  },
  turn(name) {
    return `${name}'s turn.`;
  },
};

function resetGameState() {
  for (const key in gameState) {
    gameState[key] = null;
  }
}

function getRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getShowShips(playerKey) {
  if (gameState.winner) return true;

  return gameState.mode === GAME_MODES.single
    ? players[playerKey].type === PLAYER_TYPES.human
    : gameState.turn === playerKey;
}

function getPlacementFleet() {
  const placementFleet = [];
  const board = players[gameState.turn].gameboard;

  for (const ship of FLEET) {
    const placementShip = {
      type: ship.type,
      length: ship.length,
      direction: trayDirections[ship.type],
      placed: board.isShipPlaced(ship.type),
    };
    placementFleet.push(placementShip);
  }

  return placementFleet;
}

function getHandoffPayload() {
  const kind = bothPlayersFleetsPlaced() ? "battle" : "placement";
  const template = HANDOFF_TEMPLATES[kind];

  return {
    message: template.message(players[gameState.turn].name),
    buttonText: template.buttonText,
  };
}

function getPlacedShipData(type) {
  const placement = players[gameState.turn].gameboard.getShipPlacement(type);

  if (!placement) throw new Error(`no placement of the type: ${type} fonud`);

  return {
    type,
    length: placement.length,
    direction: placement.direction,
  };
}

function getShipsOverlayData(placements) {
  return placements.map(({ type, length, direction, startCoordinates }) => {
    const [row, col] = startCoordinates;
    const isHorizontal = direction === PLACEMENT_DIRECTIONS.horizontal;
    return {
      type,
      gridArea: {
        rowStart: row + 1,
        colStart: col + 1,
        rowSpan: isHorizontal ? 1 : length,
        colSpan: isHorizontal ? length : 1,
      },
    };
  });
}

function resetTrayDirections() {
  FLEET.forEach(
    (placement) => (trayDirections[placement.type] = SHIP_DIRECTION_DEFAULT),
  );
}

function bothPlayersFleetsPlaced() {
  return (
    players.player1.gameboard.isFleetPlaced() &&
    players.player2.gameboard.isFleetPlaced()
  );
}

function renderBoards() {
  for (const [key, player] of Object.entries(players)) {
    const showShips = getShowShips(key);
    renderGameBoard({
      board: player.gameboard.board,
      boardSlot: key,
      showShips: showShips,
      isLocked: key === gameState.turn || !!gameState.winner,
      placements: showShips
        ? getShipsOverlayData(player.gameboard.getPlacements())
        : [],
    });
  }
}

function renderBoardTitles() {
  let text;
  for (const key of Object.keys(players)) {
    if (gameState.mode === GAME_MODES.multi)
      text = gameState.turn === key ? "Your grid" : "Opponent's grid";
    else text = key === "player1" ? "Your grid" : "Opponent's grid";
    renderGameboardTitle(key, text);
  }
}

// place ships randomly on gameboard (use for both players while producing game features)
function placeShipsRandomly(player) {
  const directions = Object.values(PLACEMENT_DIRECTIONS);

  for (const ship of FLEET) {
    let placed;
    do {
      const direction = getRandomItem(directions);
      const startCoordinates = [];
      if (direction === PLACEMENT_DIRECTIONS.horizontal)
        startCoordinates.push(
          Math.floor(Math.random() * BOARD_SIZE.rows),
          Math.floor(Math.random() * (BOARD_SIZE.columns - ship.length + 1)),
        );
      else if (direction === PLACEMENT_DIRECTIONS.vertical)
        startCoordinates.push(
          Math.floor(Math.random() * (BOARD_SIZE.rows - ship.length + 1)),
          Math.floor(Math.random() * BOARD_SIZE.columns),
        );
      else throw new Error(`unknown direction: ${direction}`);

      placed = player.gameboard.placeShip({
        shipType: ship.type,
        startCoordinates,
        direction,
      });
    } while (!placed);
  }
}

function resolveAttack(coordinates, opponentKey) {
  const opponent = players[opponentKey];
  const result = opponent.gameboard.receiveAttack(coordinates);
  if (result === ATTACK_RESULTS.rejected) return result;
  endTurn();
}

function playHumanTurn(coordinates, opponentKey) {
  if (
    gameState.phase !== GAME_PHASES.battle ||
    !gameState.turn ||
    players[gameState.turn].type === PLAYER_TYPES.computer ||
    gameState.turn === opponentKey
  )
    return;

  resolveAttack(coordinates, opponentKey);
}

function playComputerTurn() {
  if (!gameState.turn) return;

  setTimeout(() => {
    const opponentKey = Object.keys(players).find(
      (playerKey) => playerKey !== gameState.turn,
    );
    const opponent = players[opponentKey];

    const coordinates = getRandomItem(
      opponent.gameboard.getUnattackedCoordinates(),
    );

    const result = resolveAttack(coordinates, opponentKey);

    if (result === ATTACK_RESULTS.rejected)
      throw new Error(`Invalid coordinates passed: ${coordinates}`);
  }, 1500);
}

function createPlayers({ mode, player1Name, player2Name }) {
  players.player1 = new Player({
    type: PLAYER_TYPES.human,
    name: player1Name.trim(),
  });

  players.player2 =
    mode === GAME_MODES.single
      ? new Player({ type: PLAYER_TYPES.computer })
      : new Player({
          type: PLAYER_TYPES.human,
          name: player2Name.trim(),
        });
}

function initPlacement() {
  gameState.turn = "player1";

  if (gameState.mode === GAME_MODES.single) {
    placeShipsRandomly(players.player2);
    startPlacement();
  } else {
    startHandoff();
  }
}

function initSetup(payload) {
  if (!Object.values(GAME_MODES).includes(payload.mode))
    throw new Error(`unknown game mode: ${payload.mode}`);

  gameState.mode = payload.mode;
  createPlayers(payload);
  initPlacement();
}

function initBattle() {
  showScreen(SCREENS.game);
  gameState.turn = getRandomItem(Object.keys(players));
  if (gameState.mode === GAME_MODES.multi) startHandoff();
  else startTurn();
}

function passTurn() {
  const player1NoShipsLeft = players.player1.gameboard.allShipsSunk();
  const player2NoShipsLeft = players.player2.gameboard.allShipsSunk();

  if (player1NoShipsLeft || player2NoShipsLeft) {
    gameState.winner = player1NoShipsLeft ? players.player2 : players.player1;
    gameState.turn = null;
    gameState.phase = GAME_PHASES.over;
    renderWinner(announcements.winner(gameState.winner.name));
    renderBoards();
    return;
  }

  gameState.turn = Object.keys(players).find((key) => key !== gameState.turn);

  if (gameState.mode === GAME_MODES.multi) startHandoff();
  else startTurn();
}

function endTurn() {
  gameState.phase = GAME_PHASES.resolving;
  renderBoards();
  setTimeout(passTurn, 1200);
}

function startTurn() {
  const player = players[gameState.turn];
  gameState.phase = GAME_PHASES.battle;
  renderBoards();
  renderBoardTitles();
  renderAnnouncement(announcements.turn(player.name));
  if (player.type === PLAYER_TYPES.computer) playComputerTurn();
}

function startHandoff() {
  gameState.phase = GAME_PHASES.handoff;
  renderHandoffOverlay(getHandoffPayload());
}

function startPlacement() {
  const player = players[gameState.turn];
  gameState.phase = GAME_PHASES.placement;
  showScreen(SCREENS.placement);
  renderPlacementBoard(
    player.gameboard.board,
    getShipsOverlayData(player.gameboard.getPlacements()),
  );
  resetTrayDirections();
  renderFleet(getPlacementFleet());
  resetPlacementAnnouncement(player.gameboard.isFleetPlaced());
}

function handleRandomizePlacement() {
  const player = players[gameState.turn];
  player.gameboard.resetBoard();
  placeShipsRandomly(player);
  resetTrayDirections();
  renderPlacementBoard(
    player.gameboard.board,
    getShipsOverlayData(player.gameboard.getPlacements()),
  );
  renderFleet(getPlacementFleet());
  resetPlacementAnnouncement(player.gameboard.isFleetPlaced());
}

function handleConfirmPlacement() {
  const player = players[gameState.turn];
  const isFleetPlaced = player.gameboard.isFleetPlaced();

  if (!isFleetPlaced) renderIncompleteFleetError(isFleetPlaced);
  else if (bothPlayersFleetsPlaced()) initBattle();
  else {
    gameState.turn = "player2";
    startHandoff();
  }
}

function handleConfirmHandoff() {
  if (bothPlayersFleetsPlaced()) startTurn();
  else startPlacement();
  closeHandoffOverlay();
}

function handleShipDrop({ startCoordinates, shipType, direction }) {
  const player = players[gameState.turn];

  if (!startCoordinates) {
    renderPlacementError(player.gameboard.isFleetPlaced());
    return;
  }

  const isShipPlaced = player.gameboard.placeShip({
    startCoordinates,
    shipType: shipType,
    direction,
  });

  const isFleetPlaced = player.gameboard.isFleetPlaced();

  if (isShipPlaced) {
    renderPlacementBoard(
      player.gameboard.board,
      getShipsOverlayData(player.gameboard.getPlacements()),
    );
    renderFleet(getPlacementFleet());
    resetPlacementAnnouncement(isFleetPlaced);
  } else {
    renderPlacementError(isFleetPlaced);
  }
}

function handleRotateShip(type) {
  const player = players[gameState.turn];
  const isFleetPlaced = player.gameboard.isFleetPlaced();

  if (!type) return renderNoActiveShipError(isFleetPlaced);

  if (player.gameboard.isShipPlaced(type)) {
    const result = player.gameboard.rotateShip(type);

    if (!result) return renderRotationError(isFleetPlaced);

    renderPlacementBoard(
      player.gameboard.board,
      getShipsOverlayData(player.gameboard.getPlacements()),
    );
  } else {
    rotatePlacementShip(type, trayDirections[type]);
    renderFleet(getPlacementFleet());
  }
}

function rotatePlacementShip(type, currentDirection) {
  const isHorizontal = currentDirection === PLACEMENT_DIRECTIONS.horizontal;

  trayDirections[type] = isHorizontal
    ? PLACEMENT_DIRECTIONS.vertical
    : PLACEMENT_DIRECTIONS.horizontal;
}

function resetBoards() {
  for (const key of Object.keys(players)) {
    players[key].gameboard.resetBoard();
  }
}

function resetRound() {
  resetBoards();
  gameState.winner = null;
}

function restartGame() {
  resetRound();
  initPlacement();
}

function newGame() {
  resetRound();
  resetGameState();
  showScreen(SCREENS.menu);
  openMenu();
}

showScreen(SCREENS.menu);
openMenu();
bindEvents({
  onSquareClick: playHumanTurn,
  onMenuFormSubmit: initSetup,
  onRandomizePlacementClick: handleRandomizePlacement,
  onConfirmPlacementClick: handleConfirmPlacement,
  onConfirmHandoffClick: handleConfirmHandoff,
  onShipDrop: handleShipDrop,
  getPlacedShipData,
  onRotateShipClick: handleRotateShip,
  onRestartGameClick: restartGame,
  onNewGameClick: newGame,
});
