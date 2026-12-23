"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas?.getContext("2d");

if (!(canvas instanceof HTMLCanvasElement) || !context) {
  throw new Error("Unable to initialize the game canvas.");
}

const menuScreen = document.querySelector("#menu-screen");
const activeScreen = document.querySelector("#active-screen");
const runPanel = document.querySelector(".run-panel");
const menuTitle = document.querySelector("#menu-title");
const startButton = document.querySelector("#start-button");
const backButton = document.querySelector("#back-button");
const continueButton = document.querySelector("#continue-button");
const winScreen = document.querySelector("#win-screen");
const loseScreen = document.querySelector("#lose-screen");
const winMessage = document.querySelector("#win-message");
const loseMessage = document.querySelector("#lose-message");
const winSummary = document.querySelector("#win-summary");
const loseSummary = document.querySelector("#lose-summary");
const winRestartButton = document.querySelector("#win-restart-button");
const loseRestartButton = document.querySelector("#lose-restart-button");
const winMenuButton = document.querySelector("#win-menu-button");
const loseMenuButton = document.querySelector("#lose-menu-button");
const gameTitle = document.querySelector("#game-title");
const livesValue = document.querySelector("#lives-value");
const scoreValue = document.querySelector("#score-value");
const beltSpeedValue = document.querySelector("#belt-speed-value");
const objectiveValue = document.querySelector("#objective-value");
const runStatus = document.querySelector("#run-status");
const collisionWarning = document.querySelector("#collision-warning");
const footerMessage = document.querySelector("#footer-message");
const footerStatus = document.querySelector("#footer-status");
const progressStatus = document.querySelector("#progress-status");
const levelCards = document.querySelectorAll("[data-level]");
const levels = {
  "1": {
    title: "Level 1 — First Current",
    instructions: "Tune the rheostats and survive for 60 seconds.",
    survivalTarget: 60,
    conveyorBaseSpeed: 24,
    spawnInterval: 1.25,
    hazardSpeed: 82,
    spotlightEnabled: false,
    electricalHazardsEnabled: false,
  },
  "2": {
    title: "Level 2 — Overload",
    instructions: "Survive for 90 seconds. Avoid the spotlight and live fields.",
    survivalTarget: 90,
    conveyorBaseSpeed: 36,
    spawnInterval: 0.82,
    hazardSpeed: 122,
    spotlightEnabled: true,
    electricalHazardsEnabled: true,
  },
};
let selectedLevel = "1";
let level2Unlocked = false;
let lastProgressSecond = -1;
const progressionStorageKey = "conduit-rheostat-level-2-unlocked";

if (
  !menuScreen ||
  !activeScreen ||
  !runPanel ||
  !menuTitle ||
  !startButton ||
  !backButton ||
  !continueButton ||
  !winScreen ||
  !loseScreen ||
  !winMessage ||
  !loseMessage ||
  !winSummary ||
  !loseSummary ||
  !winRestartButton ||
  !loseRestartButton ||
  !winMenuButton ||
  !loseMenuButton ||
  !gameTitle ||
  !livesValue ||
  !scoreValue ||
  !beltSpeedValue ||
  !objectiveValue ||
  !runStatus ||
  !collisionWarning ||
  !footerMessage ||
  !footerStatus ||
  !progressStatus ||
  levelCards.length === 0
) {
  throw new Error("Unable to initialize the game interface.");
}

try {
  level2Unlocked = window.localStorage.getItem(progressionStorageKey) === "true";
} catch (error) {
  console.error("Unable to load level progression from browser storage.", error);
  progressStatus.textContent = "Browser storage is unavailable; unlock progress may not persist.";
  progressStatus.hidden = false;
}

let width = 0;
let height = 0;
let pixelRatio = 1;
let player = { x: 0, y: 0 };
let components = [];
let componentLayoutKey = "";
let draggingRheostatId = null;
let projectiles = [];
let hazards = [];
let hazardSequence = 0;
let pressedKeys = new Set();
let runActive = false;
let gameOver = false;
let currentLevel = levels["1"];
let lives = 3;
let score = 0;
let kills = 0;
let elapsedTime = 0;
let spawnTimer = 0;
let fireTimer = 0;
let invulnerabilityTimer = 0;
let lastFrameTime = 0;
let playerMovementBlocked = false;
let playerInSpotlight = false;
let spotlightExposure = 0;
let spotlightDamageApplied = false;
let spotlightClearMessageTimer = 0;

const mapWallThickness = 8;
const playerCollisionRadius = 12;
const hazardCollisionClearance = 8;
const hazardWarningClearance = 28;
const conveyorReactionTime = 0.18;
const spotlightRotationSpeed = 0.52;
const spotlightHalfAngle = Math.PI / 7;
const spotlightExposureDuration = 1.05;
const spotlightClearMessageDuration = 1.4;
const hazardCycleDuration = 5.2;
const hazardChargeDuration = 1.2;
const hazardActiveDuration = 2.8;
const movementKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
]);
const resistanceLevelCount = 5;
const resistanceLevelColors = ["#6de0aa", "#a8df72", "#ebd36b", "#f0a15f", "#ff716d"];

function getMapLayout() {
  const room = { left: 18, right: width - 18, bottom: height - 18 };
  const panelBottom = activeScreen.hidden
    ? 0
    : runPanel.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
  room.top = Math.min(height - 120, Math.max(height * 0.16, panelBottom + 18));

  const sidePlatformWidth = Math.min(48, Math.max(30, width * 0.065));
  const routeLeft = room.left + sidePlatformWidth + 20;
  const routeRight = room.right - sidePlatformWidth - 20;
  const routeHeight = room.bottom - room.top;
  const compactRoute = routeHeight < 180;
  const conveyorWidth = Math.min(42, Math.max(compactRoute ? 20 : 28, routeHeight * 0.16));
  const routeInset = mapWallThickness + conveyorWidth / 2 + 2;
  const rows = compactRoute
    ? [room.top + routeInset, room.bottom - routeInset]
    : [
      room.top + routeHeight * 0.1,
      room.top + routeHeight * 0.5,
      room.top + routeHeight * 0.9,
    ];
  const points = compactRoute
    ? [
      { x: routeLeft, y: rows[0] },
      { x: routeRight, y: rows[0] },
      { x: routeRight, y: rows[1] },
      { x: routeLeft, y: rows[1] },
    ]
    : [
      { x: routeLeft, y: rows[0] },
      { x: routeRight, y: rows[0] },
      { x: routeRight, y: rows[1] },
      { x: routeLeft, y: rows[1] },
      { x: routeLeft, y: rows[2] },
      { x: routeRight, y: rows[2] },
    ];
  const maximumHazardRadius = compactRoute ? 12 : Infinity;
  const rheostatScale = compactRoute
    ? Math.min(
      1,
      ((rows[1] - rows[0]) / 2 - playerCollisionRadius - 2) / 21,
      ((routeRight - routeLeft) * 0.27 - maximumHazardRadius - 2) / 36,
    )
    : 1;
  const pathLength = points.slice(1).reduce((length, point, index) => (
    length + Math.hypot(point.x - points[index].x, point.y - points[index].y)
  ), 0);

  return {
    room,
    rows,
    points,
    pathLength,
    conveyorWidth,
    conveyorSpeed: currentLevel.conveyorBaseSpeed,
    rollerSpacing: 19,
    routeLeft,
    routeRight,
    sidePlatformWidth,
    compactRoute,
    rheostatScale,
    maximumHazardRadius,
    bounds: {
      left: room.left + mapWallThickness + playerCollisionRadius,
      right: room.right - mapWallThickness - playerCollisionRadius,
      top: room.top + mapWallThickness + playerCollisionRadius,
      bottom: room.bottom - mapWallThickness - playerCollisionRadius,
    },
  };
}

function getRoutePosition(distance, layout) {
  let remainingDistance = distance;
  for (let index = 1; index < layout.points.length; index += 1) {
    const start = layout.points[index - 1];
    const end = layout.points[index];
    const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);
    if (remainingDistance <= segmentLength) {
      const progress = remainingDistance / segmentLength;
      return {
        x: start.x + (end.x - start.x) * progress,
        y: start.y + (end.y - start.y) * progress,
      };
    }
    remainingDistance -= segmentLength;
  }

  return layout.points[layout.points.length - 1];
}

function getRouteProjection(position, layout) {
  let routeDistance = 0;
  let closest = { distance: Infinity, alongRoute: 0, directionX: 0, directionY: 0 };

  for (let index = 1; index < layout.points.length; index += 1) {
    const start = layout.points[index - 1];
    const end = layout.points[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segmentLength = Math.hypot(dx, dy);
    const progress = Math.max(0, Math.min(1, ((position.x - start.x) * dx + (position.y - start.y) * dy) / (segmentLength ** 2)));
    const closestX = start.x + dx * progress;
    const closestY = start.y + dy * progress;
    const distance = Math.hypot(position.x - closestX, position.y - closestY);

    if (distance < closest.distance) {
      closest = {
        distance,
        alongRoute: routeDistance + segmentLength * progress,
        directionX: dx / segmentLength,
        directionY: dy / segmentLength,
      };
    }
    routeDistance += segmentLength;
  }

  return closest;
}

function updateLevelCards() {
  levelCards.forEach((card) => {
    if (!(card instanceof HTMLButtonElement)) {
      throw new Error("Level selection controls must be buttons.");
    }

    const level = card.dataset.level;
    if (!level || !levels[level]) {
      throw new Error(`Unknown game level: ${level}`);
    }

    const isLocked = level === "2" && !level2Unlocked;
    const description = card.querySelector(".level-description");
    if (!(description instanceof HTMLElement)) {
      throw new Error(`Unable to find the description for level ${level}.`);
    }

    card.disabled = isLocked;
    card.setAttribute("aria-disabled", String(isLocked));
    description.textContent = isLocked
      ? `Locked — survive Level 1 for ${levels["1"].survivalTarget} seconds to unlock.`
      : level === "1"
        ? `Learn the controls and survive for ${levels["1"].survivalTarget} seconds to unlock Level 2.`
        : `Survive for ${levels[level].survivalTarget} seconds. Avoid the spotlight and live fields.`;
  });
}

function selectLevel(level, selectedCard) {
  if (!levels[level]) {
    throw new Error(`Unknown game level: ${level}`);
  }
  if (level === "2" && !level2Unlocked) {
    return;
  }

  selectedLevel = level;
  levelCards.forEach((levelCard) => {
    const isSelected = levelCard === selectedCard;
    levelCard.classList.toggle("is-selected", isSelected);
    levelCard.setAttribute("aria-pressed", String(isSelected));
  });
}

function setProgressStatus(message) {
  progressStatus.textContent = message;
  progressStatus.hidden = !message;
}

function showOutcome(outcome, message, summary) {
  const won = outcome === "win";
  activeScreen.dataset.outcome = outcome;
  winScreen.hidden = !won;
  loseScreen.hidden = won;
  if (won) {
    winMessage.textContent = message;
    winSummary.textContent = summary;
    winRestartButton.focus();
  } else {
    loseMessage.textContent = message;
    loseSummary.textContent = summary;
    loseRestartButton.focus();
  }
}

function returnToLevelSelect() {
  runActive = false;
  gameOver = false;
  activeScreen.dataset.outcome = "";
  winScreen.hidden = true;
  loseScreen.hidden = true;
  continueButton.hidden = true;
  pressedKeys.clear();
  collisionWarning.textContent = "";
  collisionWarning.hidden = true;
  collisionWarning.dataset.state = "";
  activeScreen.hidden = true;
  menuScreen.hidden = false;
  footerMessage.textContent = "Hold the line. Survive the surge.";
  footerStatus.textContent = "SELECT LEVEL";
  menuTitle.focus();
}

function restartCurrentLevel() {
  resetRun();
  gameTitle.focus();
}

function startLevel(level) {
  const nextLevel = levels[level];
  if (!nextLevel) {
    throw new Error(`Unknown game level: ${level}`);
  }
  if (level === "2" && !level2Unlocked) {
    setProgressStatus(`Survive Level 1 for ${levels["1"].survivalTarget} seconds to unlock Level 2.`);
    menuTitle.focus();
    return;
  }

  const selectedCard = Array.from(levelCards).find((card) => card.dataset.level === level);
  if (!selectedCard) {
    throw new Error(`Unable to find the selection control for level ${level}.`);
  }
  selectLevel(level, selectedCard);
  currentLevel = nextLevel;
  gameTitle.textContent = currentLevel.title;
  footerMessage.textContent = `${currentLevel.title} — ${currentLevel.instructions}`;
  footerStatus.textContent = "RUN ACTIVE";
  menuScreen.hidden = true;
  activeScreen.hidden = false;
  activeScreen.classList.remove("level-transition");
  void activeScreen.offsetWidth;
  activeScreen.classList.add("level-transition");
  resetRun();
  gameTitle.focus();
}

updateLevelCards();

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    const level = card.dataset.level;
    if (!level || !levels[level]) {
      throw new Error(`Unknown game level: ${level}`);
    }
    selectLevel(level, card);
  });
});

startButton.addEventListener("click", () => {
  startLevel(selectedLevel);
});

backButton.addEventListener("click", () => {
  returnToLevelSelect();
});

winRestartButton.addEventListener("click", restartCurrentLevel);
loseRestartButton.addEventListener("click", restartCurrentLevel);
winMenuButton.addEventListener("click", returnToLevelSelect);
loseMenuButton.addEventListener("click", returnToLevelSelect);

continueButton.addEventListener("click", () => {
  startLevel("2");
});

window.addEventListener("keydown", (event) => {
  if (
    !runActive ||
    (event.target instanceof HTMLElement &&
      event.target.closest("button, input, select, textarea, [contenteditable='true']"))
  ) {
    return;
  }

  if (event.code === "KeyE") {
    event.preventDefault();
    if (!event.repeat) {
      operateNearestControlPoint();
    }
  } else if (movementKeys.has(event.code)) {
    event.preventDefault();
    pressedKeys.add(event.code);
  }
});

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * (width / bounds.width),
    y: (event.clientY - bounds.top) * (height / bounds.height),
  };
}

function getRheostatAt(point) {
  return components
    .filter((component) => component instanceof RheostatAssembly)
    .find((component) => Math.hypot(
      point.x - (component.x + 15 * component.scale),
      point.y - (component.y + 2 * component.scale),
    ) <= 14 * component.scale);
}

function getPanelAt(point) {
  return components
    .filter((component) => component instanceof ElectricalPanel)
    .find((panel) => (
      point.x >= panel.x &&
      point.x <= panel.x + panel.width &&
      point.y >= panel.y &&
      point.y <= panel.y + panel.height
    ));
}

function distanceToPanel(x, y, panel) {
  const nearestX = Math.max(panel.x, Math.min(panel.x + panel.width, x));
  const nearestY = Math.max(panel.y, Math.min(panel.y + panel.height, y));
  return Math.hypot(x - nearestX, y - nearestY);
}

function getStaticCollisionBounds(component) {
  if (component instanceof ElectricalPanel) {
    return {
      left: component.x,
      top: component.y,
      right: component.x + component.width,
      bottom: component.y + component.height,
    };
  }

  if (component instanceof RheostatAssembly) {
    return {
      left: component.x - 36 * component.scale,
      top: component.y - 21 * component.scale,
      right: component.x + 36 * component.scale,
      bottom: component.y + 21 * component.scale,
    };
  }

  return null;
}

function distanceToBounds(x, y, bounds) {
  const nearestX = Math.max(bounds.left, Math.min(bounds.right, x));
  const nearestY = Math.max(bounds.top, Math.min(bounds.bottom, y));
  return Math.hypot(x - nearestX, y - nearestY);
}

function getStaticObstacleAt(x, y, radius) {
  return components.find((component) => {
    const bounds = getStaticCollisionBounds(component);
    return bounds && distanceToBounds(x, y, bounds) < radius;
  });
}

function getStaticObstacleAlongSegment(start, end, padding = 0) {
  return components.find((component) => {
    const bounds = getStaticCollisionBounds(component);
    return bounds && segmentIntersectsBounds(start, end, bounds, padding);
  });
}

function circlesOverlapDuringMotion(startA, endA, radiusA, startB, endB, radiusB) {
  const relativeX = startA.x - startB.x;
  const relativeY = startA.y - startB.y;
  const motionX = (endA.x - startA.x) - (endB.x - startB.x);
  const motionY = (endA.y - startA.y) - (endB.y - startB.y);
  const motionLengthSquared = motionX ** 2 + motionY ** 2;
  const closestTime = motionLengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, -(relativeX * motionX + relativeY * motionY) / motionLengthSquared));
  const closestX = relativeX + motionX * closestTime;
  const closestY = relativeY + motionY * closestTime;
  return closestX ** 2 + closestY ** 2 <= (radiusA + radiusB) ** 2;
}

function segmentIntersectsBounds(start, end, bounds, padding = 0) {
  const expanded = {
    left: bounds.left - padding,
    top: bounds.top - padding,
    right: bounds.right + padding,
    bottom: bounds.bottom + padding,
  };
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let entryTime = 0;
  let exitTime = 1;

  for (const [origin, delta, minimum, maximum] of [
    [start.x, deltaX, expanded.left, expanded.right],
    [start.y, deltaY, expanded.top, expanded.bottom],
  ]) {
    if (delta === 0) {
      if (origin < minimum || origin > maximum) {
        return false;
      }
      continue;
    }

    const firstTime = (minimum - origin) / delta;
    const secondTime = (maximum - origin) / delta;
    entryTime = Math.max(entryTime, Math.min(firstTime, secondTime));
    exitTime = Math.min(exitTime, Math.max(firstTime, secondTime));
    if (entryTime > exitTime) {
      return false;
    }
  }

  return true;
}

function getHazardSeparation(first, second, conveyorSpeed) {
  const speedClearance = conveyorSpeed * conveyorReactionTime;
  // Route spacing must account for surges meeting across a right-angle bend.
  return (first.radius + second.radius + hazardCollisionClearance + speedClearance) * Math.SQRT2;
}

function updateRheostatStatus(rheostat, controlPointLabel = "") {
  const linkedZone = components.find((component) => (
    component instanceof HazardZone && component.rheostatId === rheostat.id
  ));
  linkedZone?.update(elapsedTime, components);
  const conveyor = components.find((component) => component instanceof ConveyorBelt);
  if (!(conveyor instanceof ConveyorBelt)) {
    throw new Error("Unable to update conveyor speed without a conveyor belt.");
  }
  conveyor.updateResistance(components);
  const speedDifference = conveyor.targetSpeed - conveyor.speed;
  const beltResponse = Math.abs(speedDifference) < 0.5
    ? `holding at ${Math.round(conveyor.speed)}`
    : `${speedDifference > 0 ? "speeding up to" : "slowing down to"} ${Math.round(conveyor.targetSpeed)}`;
  const speedFeedback = `Conveyor ${beltResponse} px/s.`;
  const interactionFeedback = controlPointLabel ? `${controlPointLabel} operated — ` : "";
  if (rheostat.isAligned()) {
    setRunFeedback(
      `${interactionFeedback}${rheostat.id} aligned: ${rheostat.coilResistance} Ω. ${linkedZone?.id} field stabilized. ${speedFeedback}`,
      "correct",
    );
    return;
  }

  setRunFeedback(
    `${interactionFeedback}${rheostat.id} misaligned: ${rheostat.coilResistance} Ω. Target ${rheostat.requiredResistance * 10} Ω (${rheostat.requiredResistance}/${resistanceLevelCount}); ${linkedZone?.id} field ${linkedZone?.fieldCondition.toLowerCase()}. ${speedFeedback}`,
    "incorrect",
  );
}

function setRunFeedback(message, state = "neutral") {
  runStatus.textContent = message;
  runStatus.dataset.state = state;
}

function setRheostatFromPointer(rheostat, point, announce = false) {
  const angle = Math.atan2(
    point.y - (rheostat.y + 2 * rheostat.scale),
    point.x - (rheostat.x + 15 * rheostat.scale),
  );
  const startAngle = -Math.PI * 0.75;
  const sweepAngle = Math.PI * 1.5;
  const fullTurn = Math.PI * 2;
  const angleTolerance = 0.0001;
  const wrappedAngle = (angle - startAngle + fullTurn) % fullTurn;
  const relativeAngle = wrappedAngle > fullTurn - angleTolerance
    ? 0
    : wrappedAngle;
  const controlPosition = Math.max(0, Math.min(1, relativeAngle / sweepAngle));
  if (rheostat.setControlPosition(controlPosition) || announce) {
    updateRheostatStatus(rheostat);
  }
}

canvas.addEventListener("pointerdown", (event) => {
  if (!runActive) {
    return;
  }

  const point = getCanvasPoint(event);
  const rheostat = getRheostatAt(point);
  if (rheostat) {
    event.preventDefault();
    draggingRheostatId = rheostat.id;
    canvas.setPointerCapture(event.pointerId);
    setRheostatFromPointer(rheostat, point, true);
    return;
  }

  const panel = getPanelAt(point);
  if (!panel) {
    return;
  }

  event.preventDefault();
  operatePanel(panel);
});

canvas.addEventListener("pointermove", (event) => {
  const point = getCanvasPoint(event);
  if (draggingRheostatId) {
    const rheostat = components.find((component) => component.id === draggingRheostatId);
    if (rheostat instanceof RheostatAssembly) {
      setRheostatFromPointer(rheostat, point);
    }
    return;
  }

  canvas.dataset.controlHover = String(Boolean(getRheostatAt(point) || getPanelAt(point)));
});

function stopRheostatDrag() {
  draggingRheostatId = null;
}

canvas.addEventListener("pointerup", stopRheostatDrag);
canvas.addEventListener("pointercancel", stopRheostatDrag);
canvas.addEventListener("lostpointercapture", stopRheostatDrag);
canvas.addEventListener("pointerleave", () => {
  if (!draggingRheostatId) {
    canvas.dataset.controlHover = "false";
  }
});

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.code);
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pressedKeys.clear();
    lastFrameTime = 0;
  }
});

function resetRun() {
  lives = 3;
  score = 0;
  kills = 0;
  elapsedTime = 0;
  lastProgressSecond = -1;
  spawnTimer = 0.65;
  fireTimer = 0;
  invulnerabilityTimer = 0;
  projectiles = [];
  hazards = [];
  hazardSequence = 0;
  draggingRheostatId = null;
  pressedKeys.clear();
  playerMovementBlocked = false;
  playerInSpotlight = false;
  spotlightExposure = 0;
  spotlightDamageApplied = false;
  spotlightClearMessageTimer = 0;
  collisionWarning.textContent = "";
  collisionWarning.hidden = true;
  collisionWarning.dataset.state = "";
  activeScreen.dataset.outcome = "";
  winScreen.hidden = true;
  loseScreen.hidden = true;
  continueButton.hidden = true;
  livesValue.textContent = `${lives} / 3`;
  scoreValue.textContent = String(score).padStart(5, "0");
  objectiveValue.textContent = `00:00 / ${formatDuration(currentLevel.survivalTarget)}`;
  setRunFeedback(currentLevel.instructions);
  footerStatus.textContent = "RUN ACTIVE";
  components = [];
  componentLayoutKey = "";
  const layout = getMapLayout();
  ensureComponents(layout);
  const spawn = getPlayerSpawnPoint(layout);
  player = {
    x: spawn.x,
    y: spawn.y,
    facingX: 0,
    facingY: -1,
  };
  gameOver = false;
  runActive = true;
  lastFrameTime = 0;
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function completeLevel() {
  if (!runActive) {
    return;
  }

  runActive = false;
  gameOver = true;
  pressedKeys.clear();
  collisionWarning.hidden = true;
  collisionWarning.dataset.state = "";

  if (selectedLevel === "1") {
    level2Unlocked = true;
    let saved = true;
    try {
      window.localStorage.setItem(progressionStorageKey, "true");
      setProgressStatus("");
    } catch (error) {
      saved = false;
      console.error("Unable to save level progression to browser storage.", error);
      setProgressStatus("Level 2 is unlocked for this session, but browser storage could not save it.");
    }
    updateLevelCards();
    continueButton.hidden = false;
    setRunFeedback(
      saved
        ? "Level 1 clear — Level 2 is unlocked and saved in this browser."
        : "Level 1 clear — Level 2 is unlocked for this session.",
      "correct",
    );
    footerStatus.textContent = "LEVEL 1 COMPLETE";
    showOutcome(
      "win",
      saved
        ? "You held the grid for 60 seconds. Level 2 is unlocked and saved in this browser."
        : "You held the grid for 60 seconds. Level 2 is unlocked for this session.",
      `FINAL SCORE ${String(score).padStart(5, "0")}  |  SURVIVED ${formatDuration(currentLevel.survivalTarget)}`,
    );
    return;
  }

  continueButton.hidden = true;
  setRunFeedback("Level 2 clear — the substation is stable.", "correct");
  footerStatus.textContent = "LEVEL 2 COMPLETE";
  showOutcome(
    "win",
    "You survived 90 seconds of overload. The substation is stable.",
    `FINAL SCORE ${String(score).padStart(5, "0")}  |  SURVIVED ${formatDuration(currentLevel.survivalTarget)}`,
  );
}

function takeDamage(message) {
  if (invulnerabilityTimer > 0 || !runActive) {
    return;
  }

  lives -= 1;
  invulnerabilityTimer = 1.1;
  livesValue.textContent = `${lives} / 3`;

  if (lives === 0) {
    runActive = false;
    gameOver = true;
    pressedKeys.clear();
    collisionWarning.hidden = true;
    collisionWarning.dataset.state = "";
    setRunFeedback(`Circuit breached — final score ${score}.`, "damage");
    continueButton.hidden = true;
    footerStatus.textContent = "CIRCUIT BREACHED";
    showOutcome(
      "lose",
      `${currentLevel.title} failed before its ${formatDuration(currentLevel.survivalTarget)} survival target.`,
      `FINAL SCORE ${String(score).padStart(5, "0")}  |  SURVIVED ${formatDuration(Math.floor(elapsedTime))}`,
    );
    return;
  }

  setRunFeedback(`${message} ${lives} ${lives === 1 ? "life" : "lives"} remaining.`, "damage");
}

function operatePanel(panel) {
  const rheostat = components.find((component) => (
    component instanceof RheostatAssembly && component.id === panel.rheostatId
  ));
  if (!(rheostat instanceof RheostatAssembly)) {
    throw new Error(`Unable to find rheostat ${panel.rheostatId} for ${panel.id}.`);
  }

  panel.activate(elapsedTime);
  rheostat.adjust();
  updateRheostatStatus(rheostat, panel.id);
}

function operateNearestControlPoint() {
  let nearest = null;
  let nearestDistance = Infinity;
  components.forEach((component) => {
    const isRheostat = component instanceof RheostatAssembly;
    const isPanel = component instanceof ElectricalPanel;
    if (!isRheostat && !isPanel) {
      return;
    }

    const distance = isRheostat
      ? Math.hypot(player.x - component.x, player.y - component.y)
      : distanceToPanel(player.x, player.y, component);
    if (distance <= component.interactionRadius && distance < nearestDistance) {
      nearest = component;
      nearestDistance = distance;
    }
  });

  if (!nearest) {
    setRunFeedback("Move closer to a rheostat or control panel to adjust resistance.");
    return;
  }

  if (nearest instanceof ElectricalPanel) {
    operatePanel(nearest);
    return;
  }

  nearest.adjust();
  updateRheostatStatus(nearest);
}

function isPlayerPositionWalkable(x, y, layout) {
  const { bounds } = layout;
  if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
    return false;
  }

  return !components.some((component) => {
    const obstacleBounds = getStaticCollisionBounds(component);
    return obstacleBounds && distanceToBounds(x, y, obstacleBounds) < playerCollisionRadius;
  });
}

function movePlayerWithinMap(deltaX, deltaY, layout) {
  const { bounds } = layout;
  const requestedX = player.x + deltaX;
  const nextX = Math.max(bounds.left, Math.min(bounds.right, requestedX));
  if (isPlayerPositionWalkable(nextX, player.y, layout)) {
    player.x = nextX;
  } else if (deltaX !== 0) {
    playerMovementBlocked = true;
  }

  const requestedY = player.y + deltaY;
  const nextY = Math.max(bounds.top, Math.min(bounds.bottom, requestedY));
  if (isPlayerPositionWalkable(player.x, nextY, layout)) {
    player.y = nextY;
  } else if (deltaY !== 0) {
    playerMovementBlocked = true;
  }

  playerMovementBlocked = playerMovementBlocked || nextX !== requestedX || nextY !== requestedY;
}

function getPlayerSpawnPoint(layout) {
  return {
    x: (layout.routeLeft + layout.routeRight) / 2,
    y: Math.max(
      layout.bounds.top,
      Math.min(layout.bounds.bottom, layout.rows[layout.rows.length - 1] + 16),
    ),
  };
}

function getSpotlight(layout, time) {
  return {
    x: (layout.room.left + layout.room.right) / 2,
    y: layout.room.top + mapWallThickness + 6,
    angle: Math.PI / 2
      + Math.sin(time * spotlightRotationSpeed - Math.PI / 2) * (Math.PI / 2 - spotlightHalfAngle),
    range: Math.hypot(
      layout.room.right - layout.room.left,
      layout.room.bottom - layout.room.top,
    ),
  };
}

function isInsideSpotlight(position, spotlight) {
  const deltaX = position.x - spotlight.x;
  const deltaY = position.y - spotlight.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance <= playerCollisionRadius) {
    return true;
  }
  if (distance > spotlight.range + playerCollisionRadius) {
    return false;
  }

  const angle = Math.atan2(deltaY, deltaX);
  const anglePadding = Math.asin(Math.min(1, playerCollisionRadius / distance));
  const angleDifference = Math.atan2(
    Math.sin(angle - spotlight.angle),
    Math.cos(angle - spotlight.angle),
  );
  return Math.abs(angleDifference) <= spotlightHalfAngle + anglePadding;
}

function updateSpotlightExposure(layout, deltaTime) {
  if (!currentLevel.spotlightEnabled) {
    playerInSpotlight = false;
    spotlightExposure = 0;
    spotlightDamageApplied = false;
    return;
  }

  const exposed = isInsideSpotlight(player, getSpotlight(layout, elapsedTime));
  if (exposed) {
    spotlightClearMessageTimer = 0;
    if (!playerInSpotlight) {
      collisionWarning.dataset.state = "spotlight";
    }
    playerInSpotlight = true;
    spotlightExposure += deltaTime;
    if (
      spotlightExposure >= spotlightExposureDuration &&
      !spotlightDamageApplied &&
      invulnerabilityTimer === 0
    ) {
      spotlightDamageApplied = true;
      takeDamage("Surveillance spotlight tracked you.");
    }
    return;
  }

  if (playerInSpotlight) {
    spotlightClearMessageTimer = spotlightClearMessageDuration;
    collisionWarning.dataset.state = "spotlight-clear";
  } else if (spotlightClearMessageTimer > 0) {
    spotlightClearMessageTimer = Math.max(0, spotlightClearMessageTimer - deltaTime);
  }
  playerInSpotlight = false;
  spotlightExposure = 0;
  spotlightDamageApplied = false;
}

function updateCollisionWarnings(conveyorSpeed) {
  const orderedHazards = [...hazards].sort((first, second) => first.distance - second.distance);
  let compressedTraffic = false;
  for (let index = 0; index < orderedHazards.length - 1; index += 1) {
    const following = orderedHazards[index];
    const leading = orderedHazards[index + 1];
    const gap = leading.distance - following.distance;
    if (gap < getHazardSeparation(following, leading, conveyorSpeed) + hazardWarningClearance) {
      following.collisionRisk = true;
      leading.collisionRisk = true;
      compressedTraffic = true;
    }
  }

  let approachingSurge = null;
  let nearestSurgeDistance = Infinity;
  hazards.forEach((hazard) => {
    const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y);
    if (distance < hazard.radius + playerCollisionRadius + hazardWarningClearance) {
      hazard.collisionRisk = true;
      if (distance < nearestSurgeDistance) {
        approachingSurge = hazard;
        nearestSurgeDistance = distance;
      }
    }
  });

  const activeField = components.find((component) => (
    component instanceof HazardZone &&
    component.isActive(elapsedTime, components) &&
    distanceToBounds(player.x, player.y, {
      left: component.x - component.width / 2,
      top: component.y - component.height / 2,
      right: component.x + component.width / 2,
      bottom: component.y + component.height / 2,
    }) < playerCollisionRadius + hazardWarningClearance
  ));
  const blockedSurge = hazards.find((hazard) => hazard.blockedBy);
  const hazardZones = components.filter((component) => component instanceof HazardZone);
  const chargingZones = hazardZones.filter((zone) => zone.isCharging(elapsedTime, components));
  const activeZones = hazardZones.filter((zone) => zone.isActive(elapsedTime, components));
  const collisionMessage = approachingSurge
    ? `COLLISION WARNING — ${approachingSurge.id} SURGE APPROACHING.`
    : blockedSurge
      ? `COLLISION WARNING — ${blockedSurge.id} HELD AT ${blockedSurge.blockedBy}.`
      : compressedTraffic
        ? "COLLISION WARNING — CONVEYOR SURGE SPACING IS TIGHT."
        : activeField
          ? `FIELD WARNING — ${activeField.id} IS ENERGIZED.`
          : playerMovementBlocked
            ? "CLEARANCE WARNING — MOVEMENT BLOCKED BY A WALL OR ELECTRICAL STRUCTURE."
            : "";
  const electricalMessage = chargingZones.length > 0
    ? `VOLTAGE SURGE SOON — CLEAR ${chargingZones.map((zone) => zone.id).join(", ")}.`
    : activeZones.length > 0 && !activeField
      ? `ELECTRICAL SURGE — ${activeZones.map((zone) => zone.id).join(", ")} LIVE.`
      : "";
  const messages = [];
  if (collisionMessage) {
    messages.push(collisionMessage);
  }
  if (electricalMessage) {
    messages.push(electricalMessage);
  }
  if (playerInSpotlight) {
    messages.push("SPOTLIGHT ACQUIRED — BREAK THE BEAM.");
  } else if (spotlightClearMessageTimer > 0) {
    messages.push("SPOTLIGHT PASSED — YOU ARE CLEAR.");
  }
  const message = messages.join("  ");

  if (collisionWarning.textContent !== message) {
    collisionWarning.textContent = message;
  }
  if (approachingSurge || blockedSurge || compressedTraffic || playerMovementBlocked) {
    collisionWarning.dataset.state = "";
  } else if (activeField || activeZones.length > 0) {
    collisionWarning.dataset.state = "electrical-active";
  } else if (chargingZones.length > 0) {
    collisionWarning.dataset.state = "electrical-warning";
  } else if (playerInSpotlight) {
    collisionWarning.dataset.state = "spotlight";
  } else if (spotlightClearMessageTimer > 0) {
    collisionWarning.dataset.state = "spotlight-clear";
  } else {
    collisionWarning.dataset.state = "";
  }
  collisionWarning.hidden = !message;
}

function updateRun(deltaTime, layout) {
  if (!runActive) {
    return;
  }

  const conveyor = components.find((component) => component instanceof ConveyorBelt);
  if (!(conveyor instanceof ConveyorBelt)) {
    throw new Error("Unable to update hazards without a conveyor belt.");
  }
  const previousPlayerPosition = { x: player.x, y: player.y };
  playerMovementBlocked = false;
  elapsedTime += deltaTime;
  score = Math.floor(elapsedTime) * 10 + kills * 25;
  scoreValue.textContent = String(score).padStart(5, "0");
  const elapsedSecond = Math.floor(elapsedTime);
  if (elapsedSecond !== lastProgressSecond) {
    lastProgressSecond = elapsedSecond;
    objectiveValue.textContent = `${formatDuration(Math.min(elapsedSecond, currentLevel.survivalTarget))} / ${formatDuration(currentLevel.survivalTarget)}`;
  }
  invulnerabilityTimer = Math.max(0, invulnerabilityTimer - deltaTime);

  let moveX = 0;
  let moveY = 0;
  if (pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA")) moveX -= 1;
  if (pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD")) moveX += 1;
  if (pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW")) moveY -= 1;
  if (pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS")) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    const magnitude = Math.hypot(moveX, moveY);
    player.facingX = moveX / magnitude;
    player.facingY = moveY / magnitude;
    movePlayerWithinMap(
      player.facingX * 245 * deltaTime,
      player.facingY * 245 * deltaTime,
      layout,
    );
  }
  const beltMotion = conveyor.getMotionAt(player);
  movePlayerWithinMap(beltMotion.x * deltaTime, beltMotion.y * deltaTime, layout);

  updateSpotlightExposure(layout, deltaTime);
  if (!runActive) {
    return;
  }

  for (const zone of components.filter((component) => component instanceof HazardZone)) {
    if (zone.contains(player, elapsedTime, components)) {
      takeDamage(`${zone.id} is live.`);
      break;
    }
  }
  if (!runActive) {
    return;
  }

  fireTimer -= deltaTime;
  if (pressedKeys.has("Space") && fireTimer <= 0) {
    projectiles.push({
      x: player.x + player.facingX * 13,
      y: player.y + player.facingY * 13,
      previousX: player.x + player.facingX * 13,
      previousY: player.y + player.facingY * 13,
      directionX: player.facingX,
      directionY: player.facingY,
      radius: 3,
      speed: 410,
    });
    fireTimer = 0.22;
  }

  projectiles = projectiles.filter((projectile) => {
    projectile.previousX = projectile.x;
    projectile.previousY = projectile.y;
    projectile.x += projectile.directionX * projectile.speed * deltaTime;
    projectile.y += projectile.directionY * projectile.speed * deltaTime;
    const blocked = getStaticObstacleAlongSegment(
      { x: projectile.previousX, y: projectile.previousY },
      { x: projectile.x, y: projectile.y },
      projectile.radius,
    );
    return !blocked && (
      projectile.x - projectile.radius > layout.room.left + mapWallThickness &&
      projectile.x + projectile.radius < layout.room.right - mapWallThickness &&
      projectile.y - projectile.radius > layout.room.top + mapWallThickness &&
      projectile.y + projectile.radius < layout.room.bottom - mapWallThickness
    );
  });

  spawnTimer -= deltaTime;
  if (spawnTimer <= 0) {
    const difficultyRamp = Math.min(0.35, elapsedTime * 0.003);
    const radius = Math.min(
      8 + Math.random() * 4 + (selectedLevel === "2" ? 2 : 0),
      layout.maximumHazardRadius,
    );
    const nextHazard = { radius };
    const spawnClear = hazards.every((hazard) => (
      hazard.distance >= getHazardSeparation(nextHazard, hazard, conveyor.speed)
    ));
    if (spawnClear) {
      const position = getRoutePosition(0, layout);
      const baseSpeed = currentLevel.hazardSpeed + Math.min(50, elapsedTime * 1.5);
      hazards.push({
        id: `SURGE-${++hazardSequence}`,
        x: position.x,
        y: position.y,
        previousX: position.x,
        previousY: position.y,
        distance: 0,
        radius,
        baseSpeed,
        speed: baseSpeed + conveyor.speed,
        phase: Math.random() * Math.PI * 2,
        collisionRisk: false,
        blockedBy: "",
      });
      spawnTimer = currentLevel.spawnInterval * (1 - difficultyRamp);
    } else {
      spawnTimer = 0.12;
    }
  }

  for (const hazard of hazards) {
    hazard.collisionRisk = false;
    hazard.blockedBy = "";
    hazard.previousX = hazard.x;
    hazard.previousY = hazard.y;
    hazard.speed = hazard.baseSpeed + conveyor.speed;
    const nextDistance = hazard.distance + hazard.speed * deltaTime;
    const nextPosition = getRoutePosition(Math.min(nextDistance, layout.pathLength), layout);
    const obstacle = getStaticObstacleAt(nextPosition.x, nextPosition.y, hazard.radius);
    if (obstacle) {
      hazard.blockedBy = obstacle.id;
      hazard.collisionRisk = true;
    } else {
      hazard.distance = nextDistance;
    }
  }

  const orderedHazards = [...hazards].sort((first, second) => first.distance - second.distance);
  for (let index = orderedHazards.length - 2; index >= 0; index -= 1) {
    const following = orderedHazards[index];
    const leading = orderedHazards[index + 1];
    const minimumGap = getHazardSeparation(following, leading, conveyor.speed);
    if (leading.distance - following.distance < minimumGap) {
      following.distance = Math.max(0, leading.distance - minimumGap);
      following.collisionRisk = true;
      leading.collisionRisk = true;
    }
  }

  for (const hazard of hazards) {
    const position = getRoutePosition(Math.min(hazard.distance, layout.pathLength), layout);
    hazard.x = position.x;
    hazard.y = position.y;
  }

  for (let hazardIndex = hazards.length - 1; hazardIndex >= 0; hazardIndex -= 1) {
    const hazard = hazards[hazardIndex];
    const projectileIndex = projectiles.findIndex((projectile) => (
      circlesOverlapDuringMotion(
        { x: projectile.previousX, y: projectile.previousY },
        { x: projectile.x, y: projectile.y },
        projectile.radius,
        { x: hazard.previousX, y: hazard.previousY },
        { x: hazard.x, y: hazard.y },
        hazard.radius,
      )
    ));

    if (projectileIndex !== -1) {
      hazards.splice(hazardIndex, 1);
      projectiles.splice(projectileIndex, 1);
      kills += 1;
      score = Math.floor(elapsedTime) * 10 + kills * 25;
      scoreValue.textContent = String(score).padStart(5, "0");
      continue;
    }

    if (circlesOverlapDuringMotion(
      previousPlayerPosition,
      player,
      playerCollisionRadius,
      { x: hazard.previousX, y: hazard.previousY },
      { x: hazard.x, y: hazard.y },
      hazard.radius,
    )) {
      hazards.splice(hazardIndex, 1);
      takeDamage("Surge impact.");
      continue;
    }

    if (hazard.distance >= layout.pathLength) {
      hazards.splice(hazardIndex, 1);
      takeDamage("A surge got through.");
    }
  }

  updateCollisionWarnings(conveyor.speed);
  if (runActive && elapsedTime >= currentLevel.survivalTarget) {
    completeLevel();
  }
}

function addSpotlightConePath(spotlight, halfAngle) {
  context.moveTo(spotlight.x, spotlight.y);
  context.arc(
    spotlight.x,
    spotlight.y,
    spotlight.range,
    spotlight.angle - halfAngle,
    spotlight.angle + halfAngle,
  );
  context.closePath();
}

function shadeOutsideSpotlight(layout, spotlight, halfAngle, opacity, blur) {
  const { room } = layout;
  context.save();
  context.beginPath();
  context.rect(room.left, room.top, room.right - room.left, room.bottom - room.top);
  context.clip();
  context.beginPath();
  context.rect(room.left, room.top, room.right - room.left, room.bottom - room.top);
  addSpotlightConePath(spotlight, halfAngle);
  context.fillStyle = `rgba(3, 8, 13, ${opacity})`;
  context.filter = `blur(${blur}px)`;
  context.fill("evenodd");
  context.restore();
}

function drawSpotlight(layout, time) {
  if (!currentLevel.spotlightEnabled) {
    return;
  }

  const { room } = layout;
  const spotlight = getSpotlight(layout, time);
  const roomWidth = room.right - room.left;
  const roomHeight = room.bottom - room.top;

  context.save();
  context.beginPath();
  context.rect(room.left, room.top, roomWidth, roomHeight);
  context.clip();
  context.beginPath();
  addSpotlightConePath(spotlight, spotlightHalfAngle);
  context.clip();
  const glow = context.createRadialGradient(
    spotlight.x,
    spotlight.y,
    2,
    spotlight.x,
    spotlight.y,
    spotlight.range,
  );
  glow.addColorStop(0, "rgba(172, 235, 255, 0.3)");
  glow.addColorStop(0.45, "rgba(112, 201, 241, 0.17)");
  glow.addColorStop(1, "rgba(84, 164, 212, 0.025)");
  context.globalCompositeOperation = "screen";
  context.fillStyle = glow;
  context.fillRect(room.left, room.top, roomWidth, roomHeight);
  context.restore();

  shadeOutsideSpotlight(layout, spotlight, spotlightHalfAngle + 0.09, 0.78, 7);
  shadeOutsideSpotlight(layout, spotlight, spotlightHalfAngle - 0.06, 0.28, 4);

  context.save();
  context.beginPath();
  context.rect(room.left, room.top, roomWidth, roomHeight);
  context.clip();
  const edgeStart = spotlight.angle - spotlightHalfAngle;
  const edgeEnd = spotlight.angle + spotlightHalfAngle;
  context.strokeStyle = "rgba(140, 224, 255, 0.5)";
  context.shadowColor = "#80dfff";
  context.shadowBlur = 12;
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(spotlight.x, spotlight.y);
  context.lineTo(
    spotlight.x + Math.cos(edgeStart) * spotlight.range,
    spotlight.y + Math.sin(edgeStart) * spotlight.range,
  );
  context.moveTo(spotlight.x, spotlight.y);
  context.lineTo(
    spotlight.x + Math.cos(edgeEnd) * spotlight.range,
    spotlight.y + Math.sin(edgeEnd) * spotlight.range,
  );
  context.stroke();

  context.translate(spotlight.x, spotlight.y);
  context.rotate(spotlight.angle);
  context.shadowBlur = 0;
  context.fillStyle = "#26383d";
  context.strokeStyle = "#a0bac0";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(0, 0, 8, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.fillStyle = "#d7f7ff";
  context.shadowColor = "#8de7ff";
  context.shadowBlur = 14;
  context.beginPath();
  context.ellipse(3, 0, 4, 3, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawHazard(hazard, time) {
  const flicker = 0.78 + Math.sin(time * 9 + hazard.phase) * 0.18;
  const glow = context.createRadialGradient(hazard.x, hazard.y, 1, hazard.x, hazard.y, hazard.radius * 2.5);
  glow.addColorStop(0, `rgba(255, 218, 156, ${flicker})`);
  glow.addColorStop(0.35, "rgba(255, 144, 89, 0.7)");
  glow.addColorStop(1, "rgba(255, 93, 62, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(hazard.x, hazard.y, hazard.radius * 2.5, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = selectedLevel === "2" ? "#ff835f" : "#ffbf73";
  context.strokeStyle = "#fff0d0";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(hazard.x, hazard.y, hazard.radius * flicker, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  if (hazard.collisionRisk) {
    const warningPulse = hazard.radius + 4 + (Math.sin(time * 14) + 1) * 2;
    context.strokeStyle = "#ff625c";
    context.shadowColor = "#ff625c";
    context.shadowBlur = 8;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(hazard.x, hazard.y, warningPulse, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;
  }
}

function drawPlayer(time) {
  if (invulnerabilityTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    return;
  }

  context.save();
  context.translate(player.x, player.y);
  context.rotate(Math.atan2(player.facingY, player.facingX) + Math.PI / 2);
  const enginePulse = 4 + Math.sin(time * 20) * 1.5;
  context.fillStyle = "#53e8c2";
  context.shadowColor = "#56ffd4";
  context.shadowBlur = 14;
  context.beginPath();
  context.moveTo(-4, 9);
  context.lineTo(0, 9 + enginePulse);
  context.lineTo(4, 9);
  context.closePath();
  context.fill();

  context.beginPath();
  context.moveTo(player.x, player.y - 12);
  context.lineTo(player.x + 10, player.y + 8);
  context.lineTo(player.x, player.y + 4);
  context.lineTo(player.x - 10, player.y + 8);
  context.closePath();
  context.fillStyle = "#a0ffe3";
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "#e2fff6";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawRun(time) {
  projectiles.forEach((projectile) => {
    context.strokeStyle = "#cafff0";
    context.shadowColor = "#58ffd5";
    context.shadowBlur = 12;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(projectile.x - projectile.directionX * 7, projectile.y - projectile.directionY * 7);
    context.lineTo(projectile.x + projectile.directionX * 7, projectile.y + projectile.directionY * 7);
    context.stroke();
    context.shadowBlur = 0;
  });

  hazards.forEach((hazard) => drawHazard(hazard, time));
  drawPlayer(time);
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  if (runActive || gameOver) {
    const layout = getMapLayout();
    ensureComponents(layout);
    const { bounds: playBounds } = layout;
    player.x = Math.max(playBounds.left, Math.min(playBounds.right, player.x));
    player.y = Math.max(playBounds.top, Math.min(playBounds.bottom, player.y));
    if (!isPlayerPositionWalkable(player.x, player.y, layout)) {
      const spawn = getPlayerSpawnPoint(layout);
      player.x = spawn.x;
      player.y = spawn.y;
    }
    hazards.forEach((hazard) => {
      const position = getRoutePosition(hazard.distance, layout);
      hazard.x = position.x;
      hazard.y = position.y;
    });
    projectiles = projectiles.filter((projectile) => (
      projectile.x - projectile.radius > layout.room.left + mapWallThickness &&
      projectile.x + projectile.radius < layout.room.right - mapWallThickness &&
      projectile.y - projectile.radius > layout.room.top + mapWallThickness &&
      projectile.y + projectile.radius < layout.room.bottom - mapWallThickness
    ));
  }
}

function drawBeam(x, y, beamWidth, beamHeight) {
  const metal = context.createLinearGradient(0, y, 0, y + beamHeight);
  metal.addColorStop(0, "#637174");
  metal.addColorStop(0.18, "#334146");
  metal.addColorStop(0.72, "#1a2529");
  metal.addColorStop(1, "#748184");
  context.fillStyle = metal;
  context.fillRect(x, y, beamWidth, beamHeight);
  context.strokeStyle = "rgba(187, 203, 199, 0.28)";
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, beamWidth - 1, beamHeight - 1);

  for (let boltX = x + 10; boltX < x + beamWidth - 7; boltX += 38) {
    context.fillStyle = "#98a6a3";
    context.beginPath();
    context.arc(boltX, y + beamHeight / 2, 1.8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#202d30";
    context.fillRect(boltX - 0.5, y + beamHeight / 2 - 0.5, 1, 1);
  }
}

function drawPanel(x, y, panelWidth, panelHeight, time, label, linkedRheostatId, nearby, feedbackActive) {
  const metal = context.createLinearGradient(x, y, x + panelWidth, y + panelHeight);
  metal.addColorStop(0, "#718084");
  metal.addColorStop(0.18, "#344247");
  metal.addColorStop(1, "#1b272b");
  context.fillStyle = "rgba(0, 0, 0, 0.42)";
  context.fillRect(x + 2, y + 3, panelWidth, panelHeight);
  context.fillStyle = metal;
  context.fillRect(x, y, panelWidth, panelHeight);
  context.strokeStyle = feedbackActive ? "#fff0b2" : nearby ? "#83f2ce" : "#97a3a1";
  context.shadowColor = feedbackActive ? "#ffe3a1" : "#56e1bb";
  context.shadowBlur = feedbackActive ? 10 : nearby ? 6 : 0;
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, panelWidth - 1, panelHeight - 1);
  context.shadowBlur = 0;

  context.fillStyle = "#152125";
  context.fillRect(x + 4, y + 5, panelWidth - 8, 17);
  context.fillStyle = feedbackActive ? "#fff0b2" : "#c3d0cc";
  context.font = panelWidth < 38 ? "4px monospace" : "6px monospace";
  context.textAlign = "left";
  context.fillText(panelWidth < 38 ? label.replace("PANEL ", "P-") : label, x + 6, y + 12, panelWidth - 17);
  context.fillStyle = "#8debd0";
  context.font = panelWidth < 38 ? "4px monospace" : "5px monospace";
  context.fillText(linkedRheostatId, x + 6, y + 20, panelWidth - 17);
  context.fillStyle = feedbackActive ? "#fff0b2" : nearby ? "#83f2ce" : "rgba(97, 226, 190, 0.75)";
  context.shadowColor = feedbackActive ? "#ffe3a1" : "#56e1bb";
  context.shadowBlur = feedbackActive ? 10 : nearby ? 9 : 7;
  context.beginPath();
  context.arc(x + panelWidth - 7, y + 10, 1.5 + (Math.sin(time * 2.2) + 1) * 0.35, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#111b1f";
  context.fillRect(x + 4, y + 27, panelWidth - 8, panelHeight - 32);
  for (let ventY = y + 31; ventY < y + panelHeight - 7; ventY += 6) {
    context.fillStyle = "rgba(146, 167, 162, 0.42)";
    context.fillRect(x + 7, ventY, panelWidth - 14, 1);
  }

  for (let boltY = y + 6; boltY < y + panelHeight - 4; boltY += panelHeight - 10) {
    context.fillStyle = "#bbc5c0";
    context.fillRect(x + 2, boltY, 2, 2);
    context.fillRect(x + panelWidth - 4, boltY, 2, 2);
  }
}

function drawMapFloor(layout, time, conveyorSpeed) {
  const { room, bounds } = layout;
  const background = context.createLinearGradient(room.left, room.top, room.right, room.bottom);
  background.addColorStop(0, "#293539");
  background.addColorStop(0.48, "#1a2529");
  background.addColorStop(1, "#111a1e");
  context.fillStyle = background;
  context.fillRect(room.left, room.top, room.right - room.left, room.bottom - room.top);

  const tileSize = 32;
  for (let tileY = room.top + 9; tileY < room.bottom - 9; tileY += tileSize) {
    for (let tileX = room.left + 9; tileX < room.right - 9; tileX += tileSize) {
      const isEvenTile = (Math.floor(tileX / tileSize) + Math.floor(tileY / tileSize)) % 2 === 0;
      context.fillStyle = isEvenTile ? "rgba(135, 151, 147, 0.055)" : "rgba(3, 9, 12, 0.1)";
      context.fillRect(tileX, tileY, tileSize - 1, tileSize - 1);
      context.strokeStyle = "rgba(176, 191, 185, 0.08)";
      context.lineWidth = 1;
      context.strokeRect(tileX + 0.5, tileY + 0.5, tileSize - 2, tileSize - 2);

      if (tileX + tileSize < bounds.left || tileX > bounds.right) {
        context.fillStyle = "rgba(190, 202, 193, 0.3)";
        context.fillRect(tileX + tileSize - 4, tileY + 4, 1.5, 1.5);
        context.fillRect(tileX + 4, tileY + tileSize - 5, 1.5, 1.5);
      }
    }
  }

  context.fillStyle = "rgba(61, 130, 107, 0.09)";
  context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  context.strokeStyle = "rgba(92, 221, 178, 0.48)";
  context.lineWidth = 1;
  context.setLineDash([4, 8]);
  context.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  context.setLineDash([]);

  const wallWidth = mapWallThickness;
  drawBeam(room.left, room.top, room.right - room.left, wallWidth);
  drawBeam(room.left, room.bottom - wallWidth, room.right - room.left, wallWidth);
  const wall = context.createLinearGradient(room.left, 0, room.left + wallWidth, 0);
  wall.addColorStop(0, "#172226");
  wall.addColorStop(0.48, "#788386");
  wall.addColorStop(1, "#293539");
  context.fillStyle = wall;
  context.fillRect(room.left, room.top + wallWidth, wallWidth, room.bottom - room.top - wallWidth * 2);
  context.fillRect(room.right - wallWidth, room.top + wallWidth, wallWidth, room.bottom - room.top - wallWidth * 2);

  if (!layout.compactRoute) {
    context.fillStyle = "rgba(192, 211, 202, 0.65)";
    context.font = "6px monospace";
    context.textAlign = "center";
    context.fillText(
      `BELT ${Math.round(conveyorSpeed)} PX/S | R+ SLOWER / R- FASTER`,
      width / 2,
      (layout.rows[0] + layout.rows[1]) / 2,
      width - 40,
    );
  }
  context.textAlign = "left";
}

function drawRelayConveyor(layout, beltOffset, time) {
  const traceRoute = () => {
    context.beginPath();
    context.moveTo(layout.points[0].x, layout.points[0].y);
    for (let index = 1; index < layout.points.length; index += 1) {
      context.lineTo(layout.points[index].x, layout.points[index].y);
    }
  };

  context.lineCap = "round";
  context.lineJoin = "round";
  traceRoute();
  context.strokeStyle = "#101719";
  context.lineWidth = layout.conveyorWidth;
  context.stroke();
  context.strokeStyle = "#788487";
  context.lineWidth = layout.conveyorWidth - 4;
  context.stroke();
  context.strokeStyle = "#303c3e";
  context.lineWidth = layout.conveyorWidth * 0.76;
  context.stroke();
  context.strokeStyle = "#182326";
  context.lineWidth = layout.conveyorWidth * 0.56;
  context.stroke();

  layout.points.slice(1).forEach((point, index) => {
    const start = layout.points[index];
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    const segmentLength = Math.hypot(dx, dy);
    const normalX = -dy / segmentLength;
    const normalY = dx / segmentLength;
    let roller = 8 + (beltOffset % layout.rollerSpacing);
    let rollerIndex = 0;

    for (let distance = roller; distance < segmentLength - 7; distance += layout.rollerSpacing) {
      const centerX = start.x + (dx / segmentLength) * distance;
      const centerY = start.y + (dy / segmentLength) * distance;
      context.beginPath();
      const rollerWidth = layout.conveyorWidth * 0.3;
      context.moveTo(centerX - normalX * rollerWidth, centerY - normalY * rollerWidth);
      context.lineTo(centerX + normalX * rollerWidth, centerY + normalY * rollerWidth);
      context.strokeStyle = rollerIndex % 4 === 0 ? "rgba(225, 183, 99, 0.95)" : "rgba(158, 177, 170, 0.78)";
      context.lineWidth = rollerIndex % 4 === 0 ? 2 : 1;
      context.stroke();
      rollerIndex += 1;
    }
  });

  layout.points.forEach((point, index) => {
    drawRelayJunction(point.x, point.y, index === 0 || index === layout.points.length - 1 ? 7 : 5, time);
  });
}

function drawRelayJunction(x, y, radius, time) {
  const pulse = 0.7 + Math.sin(time * 2.5) * 0.2;
  const glow = context.createRadialGradient(x, y, 1, x, y, radius * 3);
  glow.addColorStop(0, `rgba(122, 255, 210, ${pulse})`);
  glow.addColorStop(1, "rgba(69, 215, 175, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, y, radius * 3, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#263538";
  context.strokeStyle = "#a0b3ad";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.fillStyle = "#ddfff2";
  context.beginPath();
  context.arc(x, y, Math.max(1.5, radius * 0.28), 0, Math.PI * 2);
  context.fill();
}

class ConveyorBelt {
  constructor(layout) {
    this.layout = layout;
    this.baseSpeed = layout.conveyorSpeed;
    this.minimumSpeed = this.baseSpeed * 0.5;
    this.maximumSpeed = this.baseSpeed * 1.5;
    this.speed = this.baseSpeed;
    this.targetSpeed = this.baseSpeed;
    this.responseRate = 90;
    this.rollerSpacing = layout.rollerSpacing;
    this.offset = 0;
  }

  updateResistance(components) {
    const rheostats = components.filter((component) => component instanceof RheostatAssembly);
    if (rheostats.length === 0) {
      throw new Error("Unable to calculate conveyor speed without rheostat assemblies.");
    }

    const averageResistance = rheostats.reduce((total, rheostat) => total + rheostat.resistance, 0) / rheostats.length;
    const resistanceRange = resistanceLevelCount - 1;
    const resistanceRatio = (averageResistance - 1) / resistanceRange;
    this.targetSpeed = this.maximumSpeed - resistanceRatio * (this.maximumSpeed - this.minimumSpeed);
  }

  update(deltaTime) {
    const speedDifference = this.targetSpeed - this.speed;
    const maximumChange = this.responseRate * deltaTime;
    this.speed += Math.sign(speedDifference) * Math.min(Math.abs(speedDifference), maximumChange);
    this.offset = (this.offset + this.speed * deltaTime) % this.rollerSpacing;
  }

  getMotionAt(position) {
    const projection = getRouteProjection(position, this.layout);
    if (projection.distance > this.layout.conveyorWidth * 0.4) {
      return { x: 0, y: 0 };
    }
    return {
      x: projection.directionX * this.speed,
      y: projection.directionY * this.speed,
    };
  }

  draw(time) {
    drawRelayConveyor(this.layout, this.offset, time);
  }
}

class PlasmaConduit {
  constructor(layout) {
    this.layout = layout;
  }

  draw(time) {
    const zones = components.filter((component) => component instanceof HazardZone);
    const surging = zones.some((zone) => zone.isActive(time, components));
    const charging = !surging && zones.some((zone) => zone.isCharging(time, components));
    const plasmaColor = surging ? "#ff625c" : charging ? "#ffc46a" : "#48e5c2";
    const pulse = 0.75 + Math.sin(time * 12) * 0.2;
    const traceRoute = () => {
      context.beginPath();
      context.moveTo(this.layout.points[0].x, this.layout.points[0].y);
      for (let index = 1; index < this.layout.points.length; index += 1) {
        context.lineTo(this.layout.points[index].x, this.layout.points[index].y);
      }
    };

    context.lineCap = "round";
    context.lineJoin = "round";
    traceRoute();
    context.strokeStyle = surging
      ? `rgba(255, 90, 83, ${0.3 + pulse * 0.2})`
      : charging
        ? `rgba(255, 185, 92, ${0.3 + pulse * 0.2})`
        : "rgba(60, 223, 178, 0.42)";
    context.lineWidth = surging ? 2.6 : 2;
    context.shadowColor = plasmaColor;
    context.shadowBlur = surging ? 12 + pulse * 5 : charging ? 9 + pulse * 4 : 8;
    context.stroke();
    context.shadowBlur = 0;

    traceRoute();
    context.strokeStyle = surging
      ? "rgba(255, 220, 211, 0.82)"
      : charging ? "rgba(255, 237, 193, 0.82)" : "rgba(183, 255, 228, 0.7)";
    context.lineWidth = 1;
    context.setLineDash([2, 16]);
    context.lineDashOffset = -time * (30 + pulse * 12);
    context.stroke();
    context.setLineDash([]);
    context.lineDashOffset = 0;

    const conveyor = components.find((component) => component instanceof ConveyorBelt);
    if (!(conveyor instanceof ConveyorBelt)) {
      throw new Error("Unable to animate conduit sparks without a conveyor belt.");
    }
    const sparkSpeed = 36 + conveyor.speed * (surging ? 1.35 : charging ? 1.1 : 0.75);
    for (let spark = 0; spark < 6; spark += 1) {
      const distance = (time * sparkSpeed + (this.layout.pathLength / 6) * spark) % this.layout.pathLength;
      const position = getRoutePosition(distance, this.layout);
      context.fillStyle = surging ? "#fff3ef" : charging ? "#fff0bd" : "#d3fff1";
      context.shadowColor = plasmaColor;
      context.shadowBlur = surging ? 15 : charging ? 12 : 11;
      context.beginPath();
      context.arc(position.x, position.y, surging ? 2.5 : 2, 0, Math.PI * 2);
      context.fill();
    }
    context.shadowBlur = 0;
  }
}

class ElectricalPanel {
  constructor(id, x, y, width, height, rheostatId) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.rheostatId = rheostatId;
    this.interactionRadius = 36;
    this.feedbackUntil = 0;
  }

  activate(time) {
    this.feedbackUntil = time + 0.75;
  }

  draw(time, nearby, linkedRheostat) {
    drawPanel(
      this.x,
      this.y,
      this.width,
      this.height,
      time,
      this.id,
      linkedRheostat.id,
      nearby,
      time < this.feedbackUntil,
    );
  }
}

class RheostatAssembly {
  constructor(id, x, y, requiredResistance, scale = 1) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.scale = scale;
    this.requiredResistance = requiredResistance;
    this.requiredControlPosition = (requiredResistance - 1) / (resistanceLevelCount - 1);
    this.resistance = 1;
    this.coilResistance = 10;
    this.controlPosition = 0;
    this.alignmentError = Math.abs(this.controlPosition - this.requiredControlPosition);
    this.alignmentStatus = "MISALIGNED";
    this.fieldStrength = 1;
    this.fieldCondition = "SURGE";
    this.interactionRadius = 58;
    this.updateAlignment();
  }

  adjust() {
    this.setResistance((this.resistance % resistanceLevelCount) + 1);
  }

  setResistance(level) {
    const nextLevel = Math.max(1, Math.min(resistanceLevelCount, Math.round(level)));
    const changed = nextLevel !== this.resistance;
    this.resistance = nextLevel;
    this.coilResistance = nextLevel * 10;
    this.controlPosition = (nextLevel - 1) / (resistanceLevelCount - 1);
    this.updateAlignment();
    return changed;
  }

  setControlPosition(position) {
    const clampedPosition = Math.max(0, Math.min(1, position));
    const level = Math.round(clampedPosition * (resistanceLevelCount - 1)) + 1;
    return this.setResistance(level);
  }

  updateField(strength, condition) {
    this.fieldStrength = strength;
    this.fieldCondition = condition;
  }

  updateAlignment() {
    this.alignmentError = Math.abs(this.controlPosition - this.requiredControlPosition);
    this.alignmentStatus = this.isAligned() ? "ALIGNED" : "MISALIGNED";
  }

  isAligned() {
    return this.resistance === this.requiredResistance &&
      Math.abs(this.controlPosition - this.requiredControlPosition) < 0.001;
  }

  draw(time, nearby) {
    context.save();
    context.translate(this.x, this.y);
    context.scale(this.scale, this.scale);
    context.translate(-this.x, -this.y);
    const left = this.x - 36;
    const top = this.y - 21;
    const conditionColors = {
      IDLE: "#b6a16e",
      CHARGING: "#ffc46a",
      OVERLOAD: "#ff625c",
      STABLE: "#79e8bb",
      SURGE: "#ffad62",
    };
    const fieldColor = conditionColors[this.fieldCondition];
    context.fillStyle = "rgba(0, 0, 0, 0.45)";
    context.fillRect(left + 2, top + 3, 72, 42);
    context.fillStyle = "#394548";
    context.fillRect(left, top, 72, 42);
    context.strokeStyle = nearby ? "#83f2ce" : "#899794";
    context.lineWidth = 1;
    context.strokeRect(left + 0.5, top + 0.5, 71, 41);
    context.fillStyle = this.fieldCondition === "STABLE"
      ? "#386657"
      : this.fieldCondition === "CHARGING" ? "#806235" : "#6f5735";
    context.fillRect(left + 2, top + 2, 68, 5);
    context.fillStyle = fieldColor;
    context.font = "7px monospace";
    context.textAlign = "left";
    context.fillText(this.id, left + 5, top + 14);
    context.textAlign = "right";
    context.fillText(`TGT ${this.requiredResistance}`, left + 67, top + 14);

    for (let turn = 0; turn < 3; turn += 1) {
      context.strokeStyle = this.isAligned()
        ? (turn === 2 ? "#caffeb" : "#58cb9a")
        : (turn === 2 ? "#f2d08a" : "#c58442");
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(this.x - 17, this.y + 3, 2.5 + turn * 1.5, 8, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.strokeStyle = this.isAligned() ? "#79e8bb" : "#c58442";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(this.x - 17, this.y + 3, 2.5, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#161f22";
    context.beginPath();
    context.arc(this.x + 15, this.y + 2, 10, 0, Math.PI * 2);
    context.fill();

    const dialStartAngle = -Math.PI * 0.75;
    const dialSweepAngle = Math.PI * 1.5;
    const angle = dialStartAngle + this.controlPosition * dialSweepAngle;
    const targetAngle = dialStartAngle + this.requiredControlPosition * dialSweepAngle;
    context.beginPath();
    context.arc(this.x + 15, this.y + 2, 10, Math.PI * 0.75, Math.PI * 2.25);
    context.strokeStyle = "#9babad";
    context.lineWidth = 1;
    context.stroke();
    context.beginPath();
    context.moveTo(this.x + 15, this.y + 2);
    context.lineTo(this.x + 15 + Math.cos(angle) * 8, this.y + 2 + Math.sin(angle) * 8);
    context.strokeStyle = this.isAligned() ? "#79e8bb" : "#ffe0a3";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#fff4bc";
    context.beginPath();
    context.arc(
      this.x + 15 + Math.cos(targetAngle) * 9,
      this.y + 2 + Math.sin(targetAngle) * 9,
      1.5,
      0,
      Math.PI * 2,
    );
    context.fill();

    for (let step = 1; step <= resistanceLevelCount; step += 1) {
      context.fillStyle = step <= this.resistance ? resistanceLevelColors[step - 1] : "#596466";
      context.fillRect(left + 5 + (step - 1) * 6, top + 29, 4, 4);
    }

    context.fillStyle = "#ecf4e9";
    context.font = "7px monospace";
    context.textAlign = "center";
    context.fillText(`R${this.resistance} ${this.coilResistance}Ω`, this.x + 17, top + 32);
    context.fillStyle = fieldColor;
    context.font = "5px monospace";
    context.fillText(`FIELD ${this.fieldCondition} ${Math.round(this.fieldStrength * 100)}%`, this.x, top + 39);
    if (nearby) {
      context.fillStyle = `rgba(119, 248, 207, ${0.7 + Math.sin(time * 6) * 0.2})`;
      context.font = "6px monospace";
      context.fillText("E / DRAG", this.x, top - 7);
    }
    context.restore();
  }
}

class HazardZone {
  constructor(id, x, y, width, height, rheostatId, requiredResistance) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.rheostatId = rheostatId;
    this.requiredResistance = requiredResistance;
    this.fieldStrength = 0.25;
    this.fieldCondition = "IDLE";
  }

  isCalibrated(components) {
    const rheostat = components.find((component) => component.id === this.rheostatId);
    return rheostat instanceof RheostatAssembly && rheostat.isAligned();
  }

  getPhase(time, components) {
    if (this.isCalibrated(components)) {
      return "STABLE";
    }
    if (!currentLevel.electricalHazardsEnabled) {
      return "IDLE";
    }

    const cycleTime = time % hazardCycleDuration;
    if (cycleTime < hazardChargeDuration) {
      return "CHARGING";
    }
    if (cycleTime < hazardChargeDuration + hazardActiveDuration) {
      return "SURGE";
    }
    return "IDLE";
  }

  getSecondsUntilSurge(time, components) {
    return this.getPhase(time, components) === "CHARGING"
      ? hazardChargeDuration - (time % hazardCycleDuration)
      : null;
  }

  isActive(time, components) {
    return this.getPhase(time, components) === "SURGE";
  }

  isCharging(time, components) {
    return this.getPhase(time, components) === "CHARGING";
  }

  update(time, components) {
    const phase = this.getPhase(time, components);
    const active = phase === "SURGE";
    const charging = phase === "CHARGING";
    const rheostat = components.find((component) => component.id === this.rheostatId);
    if (rheostat instanceof RheostatAssembly) {
      const deviation = rheostat.alignmentError;
      this.fieldCondition = phase === "STABLE"
        ? "STABLE"
        : active
          ? (deviation >= 0.5 ? "OVERLOAD" : "SURGE")
          : charging ? "CHARGING" : "IDLE";
      const chargeProgress = Math.min(1, (time % hazardCycleDuration) / hazardChargeDuration);
      this.fieldStrength = phase === "STABLE"
        ? 0
        : active ? 0.55 + deviation * 0.45
          : charging ? 0.25 + chargeProgress * 0.3 : deviation * 0.25;
      rheostat.updateField(this.fieldStrength, this.fieldCondition);
    } else {
      this.fieldCondition = active ? "OVERLOAD" : phase;
      this.fieldStrength = active ? 1 : charging ? 0.25 : 0.1;
    }
  }

  contains(target, time, components) {
    if (!this.isActive(time, components)) {
      return false;
    }
    return distanceToBounds(target.x, target.y, {
      left: this.x - this.width / 2,
      top: this.y - this.height / 2,
      right: this.x + this.width / 2,
      bottom: this.y + this.height / 2,
    }) < playerCollisionRadius;
  }

  draw(time, components) {
    const phase = this.getPhase(time, components);
    const calibrated = phase === "STABLE";
    const charging = phase === "CHARGING";
    const active = phase === "SURGE";
    const left = this.x - this.width / 2;
    const top = this.y - this.height / 2;
    const pulse = 0.65 + (Math.sin(time * 15) + 1) * 0.175;
    context.save();
    context.fillStyle = calibrated
      ? "rgba(25, 102, 78, 0.72)"
      : active ? "rgba(102, 36, 35, 0.86)"
        : charging ? `rgba(103, 70, 32, ${0.72 + pulse * 0.12})`
          : "rgba(58, 42, 29, 0.72)";
    context.fillRect(left, top, this.width, this.height);
    context.save();
    context.beginPath();
    context.rect(left, top, this.width, this.height);
    context.clip();
    for (let stripeX = left - this.height; stripeX < left + this.width + this.height; stripeX += 12) {
      context.beginPath();
      context.moveTo(stripeX, top + this.height);
      context.lineTo(stripeX + this.height, top);
      context.strokeStyle = calibrated
        ? "rgba(89, 218, 162, 0.5)"
        : active ? "rgba(255, 119, 106, 0.88)"
          : charging ? `rgba(255, 193, 105, ${0.48 + pulse * 0.28})`
            : "rgba(167, 123, 65, 0.36)";
      context.lineWidth = 4;
      context.stroke();
    }
    context.restore();

    context.shadowColor = calibrated ? "#55d99d" : active ? "#ff625c" : charging ? "#ffc46a" : "#91734e";
    context.shadowBlur = active ? 8 + pulse * 8 : charging ? 3 + pulse * 5 : 0;
    context.strokeStyle = calibrated
      ? "#76e9b2"
      : active ? (this.fieldCondition === "OVERLOAD" ? "#ff625c" : "#ffad62")
        : charging ? "#ffd184" : "#91734e";
    context.lineWidth = active || charging ? 1.5 : 1;
    context.strokeRect(left + 0.5, top + 0.5, this.width - 1, this.height - 1);
    context.shadowBlur = 0;

    if (charging) {
      const chargeProgress = Math.min(1, (time % hazardCycleDuration) / hazardChargeDuration);
      context.fillStyle = `rgba(255, 205, 119, ${0.6 + pulse * 0.35})`;
      context.fillRect(left + 2, top + this.height - 3, (this.width - 4) * chargeProgress, 2);
    }

    if (charging || active) {
      context.save();
      context.lineCap = "round";
      context.lineWidth = 1;
      context.shadowColor = active ? "#ff8179" : "#ffd077";
      context.shadowBlur = active ? 8 : 5;
      const sparkCount = active ? 5 : 3;
      for (let index = 0; index < sparkCount; index += 1) {
        const driftX = (time * (active ? 0.62 : 0.3) + index * 0.381966) % 1;
        const driftY = (time * (active ? 0.43 : 0.22) + index * 0.618034) % 1;
        const sparkX = left + 4 + driftX * (this.width - 8);
        const sparkY = top + 5 + driftY * Math.max(1, this.height - 10);
        const flicker = 0.45 + (Math.sin(time * 17 + index * 3.4) + 1) * 0.275;
        context.strokeStyle = active
          ? `rgba(255, 242, 233, ${flicker})`
          : `rgba(255, 225, 166, ${flicker})`;
        context.beginPath();
        context.moveTo(sparkX - 2, sparkY - 3);
        context.lineTo(sparkX + 1, sparkY - 1);
        context.lineTo(sparkX - 1, sparkY + 1);
        context.lineTo(sparkX + 2, sparkY + 3);
        context.stroke();
      }
      context.restore();
    }

    context.fillStyle = calibrated
      ? "#c1ffe1"
      : active ? (this.fieldCondition === "OVERLOAD" ? "#ffe0db" : "#fff0ce")
        : charging ? "#ffe0a3" : "#c1a16c";
    context.font = "6px monospace";
    context.textAlign = "center";
    const secondsUntilSurge = this.getSecondsUntilSurge(time, components);
    const label = calibrated
      ? `${this.id} SAFE`
      : charging ? `${this.id} ${secondsUntilSurge.toFixed(1)}s`
        : `${this.id} ${active ? this.fieldCondition : "IDLE"}`;
    context.fillText(label, this.x, this.y + 2, this.width - 4);
    context.restore();
  }
}

function ensureComponents(layout) {
  const key = [width, height, layout.room.top.toFixed(1), currentLevel.conveyorBaseSpeed].join(":");
  if (key === componentLayoutKey) {
    return;
  }

  const resistances = new Map(
    components
      .filter((component) => component instanceof RheostatAssembly)
      .map((component) => [component.id, component.resistance]),
  );
  const span = layout.routeRight - layout.routeLeft;
  const gap = layout.rows[1] - layout.rows[0];
  const zoneWidth = Math.min(64, Math.max(44, span * 0.16));
  const zoneHeight = Math.min(26, Math.max(18, gap * 0.3));
  const centerGapY = (layout.rows[0] + layout.rows[layout.rows.length - 1]) / 2;
  const firstGapY = layout.compactRoute
    ? centerGapY
    : (layout.rows[0] + layout.rows[1]) / 2;
  const secondGapY = layout.compactRoute
    ? centerGapY
    : (layout.rows[1] + layout.rows[2]) / 2;
  const panelHeight = Math.min(76, Math.max(34, (layout.room.bottom - layout.room.top) * 0.42));
  const panelY = (layout.rows[0] + layout.rows[1]) / 2 - panelHeight / 2;
  const rheostatOne = new RheostatAssembly(
    "R-01",
    layout.routeLeft + span * 0.27,
    firstGapY,
    3,
    layout.rheostatScale,
  );
  const rheostatTwo = new RheostatAssembly(
    "R-02",
    layout.routeLeft + span * 0.73,
    secondGapY,
    4,
    layout.rheostatScale,
  );
  const resistanceOne = resistances.get(rheostatOne.id);
  const resistanceTwo = resistances.get(rheostatTwo.id);
  if (resistanceOne !== undefined) {
    rheostatOne.setResistance(resistanceOne);
  }
  if (resistanceTwo !== undefined) {
    rheostatTwo.setResistance(resistanceTwo);
  }

  components = [
    new ConveyorBelt(layout),
    new PlasmaConduit(layout),
    new ElectricalPanel("PANEL A", layout.room.left + 4, panelY, layout.sidePlatformWidth, panelHeight, rheostatOne.id),
    new ElectricalPanel(
      "PANEL B",
      layout.room.right - layout.sidePlatformWidth - 4,
      panelY,
      layout.sidePlatformWidth,
      panelHeight,
      rheostatTwo.id,
    ),
    rheostatOne,
    new HazardZone(
      "HZ-01",
      layout.routeLeft + span * 0.74,
      firstGapY,
      zoneWidth,
      zoneHeight,
      rheostatOne.id,
      rheostatOne.requiredResistance,
    ),
    rheostatTwo,
    new HazardZone(
      "HZ-02",
      layout.routeLeft + span * 0.26,
      secondGapY,
      zoneWidth,
      zoneHeight,
      rheostatTwo.id,
      rheostatTwo.requiredResistance,
    ),
  ];
  const conveyor = components.find((component) => component instanceof ConveyorBelt);
  if (!(conveyor instanceof ConveyorBelt)) {
    throw new Error("Unable to initialize substation conveyor.");
  }
  conveyor.updateResistance(components);
  conveyor.speed = conveyor.targetSpeed;
  componentLayoutKey = key;
}

function drawComponents(time) {
  components.forEach((component) => {
    if (component instanceof ConveyorBelt) {
      component.draw(time);
    } else if (component instanceof PlasmaConduit) {
      component.draw(time);
    } else if (component instanceof ElectricalPanel) {
      const linkedRheostat = components.find((candidate) => (
        candidate instanceof RheostatAssembly && candidate.id === component.rheostatId
      ));
      if (!(linkedRheostat instanceof RheostatAssembly)) {
        throw new Error(`Unable to find rheostat ${component.rheostatId} for ${component.id}.`);
      }
      const nearby = distanceToPanel(player.x, player.y, component) <= component.interactionRadius;
      component.draw(time, nearby, linkedRheostat);
    } else if (component instanceof RheostatAssembly) {
      const nearby = Math.hypot(player.x - component.x, player.y - component.y) < component.interactionRadius;
      component.draw(time, nearby);
    } else if (component instanceof HazardZone) {
      component.draw(time, components);
    }
  });
}

function updateComponentFields(time) {
  components.forEach((component) => {
    if (component instanceof HazardZone) {
      component.update(time, components);
    }
  });
}

function updateConveyors(deltaTime) {
  components.forEach((component) => {
    if (component instanceof ConveyorBelt) {
      component.update(deltaTime);
      const speedLabel = `${Math.round(component.speed)} px/s`;
      if (beltSpeedValue.textContent !== speedLabel) {
        beltSpeedValue.textContent = speedLabel;
      }
    }
  });
}

function render(timestamp) {
  const time = timestamp / 1000;
  const deltaTime = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;
  const layout = getMapLayout();
  ensureComponents(layout);
  updateConveyors(deltaTime);
  updateRun(deltaTime, layout);
  updateComponentFields(runActive || gameOver ? elapsedTime : time);
  context.clearRect(0, 0, width, height);

  const conveyor = components.find((component) => component instanceof ConveyorBelt);
  if (!(conveyor instanceof ConveyorBelt)) {
    throw new Error("Unable to render substation without a conveyor belt.");
  }
  drawMapFloor(layout, time, conveyor.speed);
  drawComponents(runActive || gameOver ? elapsedTime : time);

  if (runActive || gameOver) {
    drawRun(time);
    if (currentLevel.spotlightEnabled) {
      drawSpotlight(layout, elapsedTime);
    }
  }

  requestAnimationFrame(render);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(render);
