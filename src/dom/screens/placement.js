import { createShipElement, createGridElement } from "../elements.js";

const PLACEMENT_STATE = {
  idle: "idle",
  shipDrag: "shipDrag",
  placementError: "placementError",
  incompleteFleet: "incompleteFleet",
  noActiveShip: "noActiveShip",
  rotationError: "rotationError",
  ready: "ready",
};

const ANNOUNCEMENT_MESSAGES = {
  [PLACEMENT_STATE.idle]:
    "Drag and drop ships from the tray onto the grid or randomize placement.",
  [PLACEMENT_STATE.shipDrag]: "Drop the ship onto a grid square to place it.",
  [PLACEMENT_STATE.placementError]: "Incorrect placement area, try again!",
  [PLACEMENT_STATE.incompleteFleet]: "Place all your ships before confirming.",
  [PLACEMENT_STATE.noActiveShip]:
    "No ship selected, select a ship to rotate it!",
  [PLACEMENT_STATE.rotationError]:
    "Rotation not possible from this position, make sure there's enough room around the ship!",
  [PLACEMENT_STATE.ready]:
    "All ships placed, click confirm to proceed or make adjustments!",
};

const TIMED_STATES = [
  PLACEMENT_STATE.shipDrag,
  PLACEMENT_STATE.placementError,
  PLACEMENT_STATE.incompleteFleet,
  PLACEMENT_STATE.noActiveShip,
  PLACEMENT_STATE.rotationError,
];

const PLACEMENT_ERROR_TIMEOUT_MS = 5000;
let errorTimer = null;
let activeShipType = null;
let isFleetPlaced = false;

function setActiveShip(type = null) {
  if (activeShipType === null && type === null) return;

  activeShipType = type;

  renderActiveShip();
}

function renderActiveShip() {
  document
    .querySelectorAll(`[data-ship-type]:not(.square).active`)
    .forEach((ship) => ship.classList.remove("active"));

  document
    .querySelectorAll(
      `[data-ship-type="${activeShipType}"]:not(.square):not(.placed)`,
    )
    .forEach((ship) => ship.classList.add("active"));
}

function renderPlacementAnnouncement(text) {
  document.querySelector(".ship-placement__announcement").textContent = text;
}

function setIsFleetPlaced(bool) {
  isFleetPlaced = bool;
}

function setPlacementState(next) {
  clearTimeout(errorTimer);
  renderPlacementAnnouncement(ANNOUNCEMENT_MESSAGES[next]);

  if (TIMED_STATES.includes(next)) {
    errorTimer = setTimeout(
      () => setPlacementState(getPlacementIdleState()),
      PLACEMENT_ERROR_TIMEOUT_MS,
    );
  }
}

function getPlacementIdleState() {
  return isFleetPlaced ? PLACEMENT_STATE.ready : PLACEMENT_STATE.idle;
}

export function resetPlacementAnnouncement(isFleetPlaced) {
  setIsFleetPlaced(isFleetPlaced);
  setPlacementState(getPlacementIdleState());
}

export function renderPlacementError(isFleetPlaced) {
  setIsFleetPlaced(isFleetPlaced);
  setPlacementState(PLACEMENT_STATE.placementError);
}

export function renderIncompleteFleetError(isFleetPlaced) {
  setIsFleetPlaced(isFleetPlaced);
  setPlacementState(PLACEMENT_STATE.incompleteFleet);
}

export function renderRotationError(isFleetPlaced) {
  setIsFleetPlaced(isFleetPlaced);
  setPlacementState(PLACEMENT_STATE.rotationError);
}

export function renderNoActiveShipError(isFleetPlaced) {
  setIsFleetPlaced(isFleetPlaced);
  setPlacementState(PLACEMENT_STATE.noActiveShip);
}

function getPlacementShipData(ship) {
  const { shipType: type, direction, length } = ship.dataset;

  return {
    type,
    direction: direction,
    length: Number(length),
  };
}

function setShipSquaresLifted(shipType, isLifted) {
  const placedShipSquares = document.querySelectorAll(
    `[data-board="placement"] [data-ship-type="${shipType}"]`,
  );

  placedShipSquares.forEach((square) =>
    square.classList.toggle("lifted", isLifted),
  );
}

function setDragging(active) {
  document.body.classList.toggle("is-dragging", active);
}

function createGhostShip({ length, type, direction }) {
  const ship = createShipElement({ length, type, direction });
  ship.classList.add("ghost");

  return ship;
}

function positionGhostShip(event, ship) {
  ship.style.left = `${event.clientX}px`;
  ship.style.top = `${event.clientY}px`;
}

export function renderFleet(fleet) {
  const fleetElement = document.querySelector(".fleet__ships");
  const ships = [];

  for (const item of fleet) {
    ships.push(createShipElement(item));
  }
  fleetElement.replaceChildren(...ships);
  renderActiveShip();
}

export function renderPlacementBoard(board, placements) {
  const slot = document.querySelector(
    "[data-board='placement'] .gameboard__slot",
  );
  slot.replaceChildren(
    createGridElement({ board, showShips: true, placements }),
  );
  renderActiveShip();
}

function handleClick(e, callbacks) {
  const actionButton = e.target.closest("[data-action]");
  const ship = e.target.closest(".ship:not(.placed)");

  if (actionButton) handleActionButtonClick(actionButton, callbacks);
  else if (ship) handleShipClick(ship);
  else setActiveShip();
}

function handleShipClick(ship) {
  setActiveShip(ship.dataset.shipType);
}

function handleActionButtonClick(button, callbacks) {
  switch (button.dataset.action) {
    case "randomize":
      setActiveShip(null);
      callbacks.onRandomizePlacementClick();
      break;
    case "confirmPlacement":
      callbacks.onConfirmPlacementClick();
      break;
    case "rotate":
      callbacks.onRotateShipClick(activeShipType);
      break;
  }
}

function handlePointerdown(event, callbacks) {
  const placementShip = event.target.closest(
    ".fleet__ships .ship:not(.placed)",
  );
  const placedShip = event.target.closest(
    "[data-board='placement'] .square.ship:not(.lifted)",
  );

  if (placementShip || placedShip)
    handleShipPointerdown({
      event,
      ship: placementShip || placedShip,
      callbacks,
    });
}

function handleShipPointerdown({ event, ship, callbacks }) {
  ship.setPointerCapture(event.pointerId);

  setTimeout(() => {
    if (ship.hasPointerCapture(event.pointerId)) {
      handleStartShipDrag({ event, ship, callbacks });
    }
  }, 100);
}

function handleStartShipDrag({ event, ship, callbacks }) {
  if (ship.classList.contains("square")) {
    const type = ship.dataset.shipType;
    startShipDrag({
      event,
      shipData: callbacks.getPlacedShipData(type),
      callbacks,
      onEnter: () => setShipSquaresLifted(type, true),
      onEnd: () => setShipSquaresLifted(type, false),
    });
  } else {
    startShipDrag({
      event,
      shipData: getPlacementShipData(ship),
      callbacks,
    });
  }
}

function startShipDrag({ event, shipData, callbacks, onEnter, onEnd }) {
  setPlacementState(PLACEMENT_STATE.shipDrag);

  const body = document.querySelector("body");
  const dragState = {
    pointerId: event.pointerId,
  };

  const ghostShip = createGhostShip(shipData);
  positionGhostShip(event, ghostShip);
  body.append(ghostShip);
  setActiveShip(shipData.type);

  ghostShip.setPointerCapture(dragState.pointerId);

  const controller = new AbortController();

  onEnter?.();
  setDragging(true);

  ghostShip.addEventListener(
    "pointermove",
    (e) =>
      handleShipDragMove({
        event: e,
        ship: ghostShip,
      }),
    { signal: controller.signal },
  );

  ghostShip.addEventListener(
    "pointerup",
    (e) => {
      handleShipDragEnd({
        event: e,
        shipType: shipData.type,
        direction: shipData.direction,
        callbacks,
      });

      endShipDrag({ ghostShip, controller, onEnd });
    },
    { signal: controller.signal },
  );

  ghostShip.addEventListener(
    "pointercancel",
    () => {
      endShipDrag({ ghostShip, controller, onEnd });
      setPlacementState(getPlacementIdleState());
    },
    {
      signal: controller.signal,
    },
  );
}

function endShipDrag({ ghostShip, controller, onEnd }) {
  onEnd?.();
  setDragging(false);
  ghostShip.remove();
  controller.abort();
}

function handleShipDragMove({ event, ship }) {
  ship.style.left = `${event.clientX}px`;
  ship.style.top = `${event.clientY}px`;
}

function handleShipDragEnd({ event, shipType, direction, callbacks }) {
  const square = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest("[data-board='placement'] .square");

  callbacks.onShipDrop({
    startCoordinates: square
      ? [Number(square.dataset.row), Number(square.dataset.column)]
      : null,
    shipType,
    direction,
  });
}

export function bindPlacementEvents(callbacks) {
  const screen = document.querySelector("[data-screen='placement']");

  screen.addEventListener("click", (e) => handleClick(e, callbacks));
  screen.addEventListener("pointerdown", (e) =>
    handlePointerdown(e, callbacks),
  );
}
