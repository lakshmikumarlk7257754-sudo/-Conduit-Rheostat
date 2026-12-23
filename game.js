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
const retryButton = document.querySelector("#retry-button");
const gameTitle = document.querySelector("#game-title");
const livesValue = document.querySelector("#lives-value");
const scoreValue = document.querySelector("#score-value");
const runStatus = document.querySelector("#run-status");
const footerMessage = document.querySelector("#footer-message");
const footerStatus = document.querySelector("#footer-status");
const levelCards = document.querySelectorAll("[data-level]");
const levels = {
  "1": {
    title: "Level 1 — First Current",
    spawnInterval: 1.25,
    hazardSpeed: 82,
  },
  "2": {
    title: "Level 2 — Overload",
    spawnInterval: 0.82,
    hazardSpeed: 122,
  },
};
let selectedLevel = "1";

if (
  !menuScreen ||
  !activeScreen ||
  !runPanel ||
  !menuTitle ||
  !startButton ||
  !backButton ||
  !retryButton ||
  !gameTitle ||
  !livesValue ||
  !scoreValue ||
  !runStatus ||
  !footerMessage ||
  !footerStatus ||
  levelCards.length === 0
) {
  throw new Error("Unable to initialize the game interface.");
}

let width = 0;
let height = 0;
let pixelRatio = 1;
let player = { x: 0, y: 0 };
let projectiles = [];
let hazards = [];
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

function getMapLayout() {
  const room = { left: 18, right: width - 18, bottom: height - 18 };
  const panelBottom = activeScreen.hidden
    ? 0
    : runPanel.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
  room.top = Math.min(height - 120, Math.max(height * 0.16, panelBottom + 18));

  const sidePlatformWidth = Math.min(42, Math.max(20, width * 0.065));
  const routeLeft = room.left + sidePlatformWidth + 18;
  const routeRight = room.right - sidePlatformWidth - 18;
  const routeHeight = room.bottom - room.top;
  const conveyorWidth = Math.min(42, routeHeight * 0.22);
  const rows = [
    room.top + routeHeight * 0.22,
    room.top + routeHeight * 0.5,
    room.top + routeHeight * 0.78,
  ];
  const points = [
    { x: routeLeft, y: rows[0] },
    { x: routeRight, y: rows[0] },
    { x: routeRight, y: rows[1] },
    { x: routeLeft, y: rows[1] },
    { x: routeLeft, y: rows[2] },
    { x: routeRight, y: rows[2] },
  ];
  const pathLength = points.slice(1).reduce((length, point, index) => (
    length + Math.hypot(point.x - points[index].x, point.y - points[index].y)
  ), 0);

  return {
    room,
    rows,
    points,
    pathLength,
    conveyorWidth,
    routeLeft,
    routeRight,
    sidePlatformWidth,
    bounds: {
      left: routeLeft + 10,
      right: routeRight - 10,
      top: Math.max(room.top + 15, rows[0] - 20),
      bottom: Math.min(room.bottom - 15, rows[2] + 20),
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

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    const level = card.dataset.level;
    if (!level || !levels[level]) {
      throw new Error(`Unknown game level: ${level}`);
    }

    selectedLevel = level;
    levelCards.forEach((levelCard) => {
      const isSelected = levelCard === card;
      levelCard.classList.toggle("is-selected", isSelected);
      levelCard.setAttribute("aria-pressed", String(isSelected));
    });
  });
});

startButton.addEventListener("click", () => {
  currentLevel = levels[selectedLevel];
  menuScreen.hidden = true;
  activeScreen.hidden = false;
  gameTitle.textContent = currentLevel.title;
  footerMessage.textContent = `${currentLevel.title} — defend the reactor.`;
  footerStatus.textContent = "RUN ACTIVE";
  resetRun();
  gameTitle.focus();
});

backButton.addEventListener("click", () => {
  runActive = false;
  pressedKeys.clear();
  activeScreen.hidden = true;
  menuScreen.hidden = false;
  footerMessage.textContent = "Hold the line. Survive the surge.";
  footerStatus.textContent = "SELECT LEVEL";
  menuTitle.focus();
});

retryButton.addEventListener("click", () => {
  resetRun();
  gameTitle.focus();
});

window.addEventListener("keydown", (event) => {
  if (runActive && movementKeys.has(event.code)) {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("button, input, select, textarea, [contenteditable='true']")
    ) {
      return;
    }

    event.preventDefault();
    pressedKeys.add(event.code);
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
  spawnTimer = 0.65;
  fireTimer = 0;
  invulnerabilityTimer = 0;
  projectiles = [];
  hazards = [];
  pressedKeys.clear();
  const layout = getMapLayout();
  player = {
    x: (layout.routeLeft + layout.routeRight) / 2,
    y: layout.rows[2] + 16,
    facingX: 0,
    facingY: -1,
  };
  gameOver = false;
  runActive = true;
  lastFrameTime = 0;
  retryButton.hidden = true;
  livesValue.textContent = `${lives} / 3`;
  scoreValue.textContent = String(score).padStart(5, "0");
  runStatus.textContent = "Protect the reactor. Stay sharp.";
  footerStatus.textContent = "RUN ACTIVE";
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
    runStatus.textContent = `Circuit breached — final score ${score}.`;
    retryButton.hidden = false;
    footerStatus.textContent = "CIRCUIT BREACHED";
    return;
  }

  runStatus.textContent = `${message} ${lives} ${lives === 1 ? "life" : "lives"} remaining.`;
}

function updateRun(deltaTime, layout) {
  if (!runActive) {
    return;
  }

  elapsedTime += deltaTime;
  score = Math.floor(elapsedTime) * 10 + kills * 25;
  scoreValue.textContent = String(score).padStart(5, "0");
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
    player.x += player.facingX * 245 * deltaTime;
    player.y += player.facingY * 245 * deltaTime;
  }
  player.x = Math.max(layout.bounds.left, Math.min(layout.bounds.right, player.x));
  player.y = Math.max(layout.bounds.top, Math.min(layout.bounds.bottom, player.y));

  fireTimer -= deltaTime;
  if (pressedKeys.has("Space") && fireTimer <= 0) {
    projectiles.push({
      x: player.x + player.facingX * 13,
      y: player.y + player.facingY * 13,
      directionX: player.facingX,
      directionY: player.facingY,
      radius: 3,
      speed: 410,
    });
    fireTimer = 0.22;
  }

  projectiles = projectiles.filter((projectile) => {
    projectile.x += projectile.directionX * projectile.speed * deltaTime;
    projectile.y += projectile.directionY * projectile.speed * deltaTime;
    return (
      projectile.x + projectile.radius > layout.room.left &&
      projectile.x - projectile.radius < layout.room.right &&
      projectile.y + projectile.radius > layout.room.top &&
      projectile.y - projectile.radius < layout.room.bottom
    );
  });

  spawnTimer -= deltaTime;
  if (spawnTimer <= 0) {
    const difficultyRamp = Math.min(0.35, elapsedTime * 0.003);
    const radius = 8 + Math.random() * 4 + (selectedLevel === "2" ? 2 : 0);
    const position = getRoutePosition(0, layout);
    hazards.push({
      x: position.x,
      y: position.y,
      distance: 0,
      radius,
      speed: currentLevel.hazardSpeed + Math.min(50, elapsedTime * 1.5),
      phase: Math.random() * Math.PI * 2,
    });
    spawnTimer = currentLevel.spawnInterval * (1 - difficultyRamp);
  }

  for (const hazard of hazards) {
    hazard.distance += hazard.speed * deltaTime;
    const position = getRoutePosition(hazard.distance, layout);
    hazard.x = position.x;
    hazard.y = position.y;
  }

  for (let hazardIndex = hazards.length - 1; hazardIndex >= 0; hazardIndex -= 1) {
    const hazard = hazards[hazardIndex];
    const projectileIndex = projectiles.findIndex((projectile) => (
      Math.hypot(projectile.x - hazard.x, projectile.y - hazard.y) < projectile.radius + hazard.radius
    ));

    if (projectileIndex !== -1) {
      hazards.splice(hazardIndex, 1);
      projectiles.splice(projectileIndex, 1);
      kills += 1;
      score = Math.floor(elapsedTime) * 10 + kills * 25;
      scoreValue.textContent = String(score).padStart(5, "0");
      continue;
    }

    if (Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.radius + 10) {
      hazards.splice(hazardIndex, 1);
      takeDamage("Surge impact.");
      continue;
    }

    if (hazard.distance >= layout.pathLength) {
      hazards.splice(hazardIndex, 1);
      takeDamage("A surge got through.");
    }
  }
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

  if (gameOver) {
    const gradient = context.createLinearGradient(0, height * 0.38, 0, height * 0.62);
    gradient.addColorStop(0, "rgba(6, 13, 17, 0)");
    gradient.addColorStop(0.35, "rgba(6, 13, 17, 0.9)");
    gradient.addColorStop(0.65, "rgba(6, 13, 17, 0.9)");
    gradient.addColorStop(1, "rgba(6, 13, 17, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, height * 0.35, width, height * 0.3);
    context.fillStyle = "#ff9278";
    context.font = "600 18px monospace";
    context.textAlign = "center";
    context.fillText("CIRCUIT BREACHED", width / 2, height / 2 + 6);
    context.textAlign = "left";
  }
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
    const { bounds: playBounds } = layout;
    player.x = Math.max(playBounds.left, Math.min(playBounds.right, player.x));
    player.y = Math.max(playBounds.top, Math.min(playBounds.bottom, player.y));
    hazards.forEach((hazard) => {
      const position = getRoutePosition(hazard.distance, layout);
      hazard.x = position.x;
      hazard.y = position.y;
    });
    projectiles = projectiles.filter((projectile) => (
      projectile.x + projectile.radius > layout.room.left &&
      projectile.x - projectile.radius < layout.room.right &&
      projectile.y + projectile.radius > layout.room.top &&
      projectile.y - projectile.radius < layout.room.bottom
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

function drawPanel(x, y, panelWidth, panelHeight, time, label) {
  const metal = context.createLinearGradient(x, y, x + panelWidth, y + panelHeight);
  metal.addColorStop(0, "#718084");
  metal.addColorStop(0.18, "#344247");
  metal.addColorStop(1, "#1b272b");
  context.fillStyle = "rgba(0, 0, 0, 0.42)";
  context.fillRect(x + 2, y + 3, panelWidth, panelHeight);
  context.fillStyle = metal;
  context.fillRect(x, y, panelWidth, panelHeight);
  context.strokeStyle = "#97a3a1";
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, panelWidth - 1, panelHeight - 1);

  context.fillStyle = "#152125";
  context.fillRect(x + 4, y + 5, panelWidth - 8, 17);
  context.fillStyle = "#c3d0cc";
  context.font = "6px monospace";
  context.textAlign = "left";
  context.fillText(label, x + 6, y + 15, panelWidth - 12);
  context.fillStyle = "rgba(97, 226, 190, 0.75)";
  context.shadowColor = "#56e1bb";
  context.shadowBlur = 7;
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

function drawMapFloor(layout, time) {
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

  const wallWidth = 8;
  drawBeam(room.left, room.top, room.right - room.left, wallWidth);
  drawBeam(room.left, room.bottom - wallWidth, room.right - room.left, wallWidth);
  const wall = context.createLinearGradient(room.left, 0, room.left + wallWidth, 0);
  wall.addColorStop(0, "#172226");
  wall.addColorStop(0.48, "#788386");
  wall.addColorStop(1, "#293539");
  context.fillStyle = wall;
  context.fillRect(room.left, room.top + wallWidth, wallWidth, room.bottom - room.top - wallWidth * 2);
  context.fillRect(room.right - wallWidth, room.top + wallWidth, wallWidth, room.bottom - room.top - wallWidth * 2);

  const platformHeight = Math.min(84, (layout.rows[1] - layout.rows[0]) * 0.68);
  const platformY = layout.rows[1] - platformHeight / 2;
  drawPanel(room.left + 4, platformY, layout.sidePlatformWidth, platformHeight, time, "REL A");
  drawPanel(room.right - layout.sidePlatformWidth - 4, platformY, layout.sidePlatformWidth, platformHeight, time, "REL B");

  context.fillStyle = "rgba(192, 211, 202, 0.65)";
  context.font = "6px monospace";
  context.textAlign = "center";
  context.fillText("RELAY TRENCH / WALKWAY", width / 2, (layout.rows[0] + layout.rows[1]) / 2);
  context.textAlign = "left";
}

function drawRelayConveyor(layout, time) {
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

  traceRoute();
  context.strokeStyle = "rgba(78, 211, 173, 0.38)";
  context.lineWidth = 1.5;
  context.shadowColor = "#48e5c2";
  context.shadowBlur = 6;
  context.stroke();
  context.shadowBlur = 0;

  traceRoute();
  context.strokeStyle = "rgba(177, 255, 224, 0.78)";
  context.lineWidth = 2;
  context.setLineDash([2, 16]);
  context.lineDashOffset = -time * 30;
  context.stroke();
  context.setLineDash([]);
  context.lineDashOffset = 0;

  layout.points.slice(1).forEach((point, index) => {
    const start = layout.points[index];
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    const segmentLength = Math.hypot(dx, dy);
    const normalX = -dy / segmentLength;
    const normalY = dx / segmentLength;
    let roller = 0;

    for (let distance = 11; distance < segmentLength - 7; distance += 19) {
      const centerX = start.x + (dx / segmentLength) * distance;
      const centerY = start.y + (dy / segmentLength) * distance;
      context.beginPath();
      const rollerWidth = layout.conveyorWidth * 0.3;
      context.moveTo(centerX - normalX * rollerWidth, centerY - normalY * rollerWidth);
      context.lineTo(centerX + normalX * rollerWidth, centerY + normalY * rollerWidth);
      context.strokeStyle = roller % 4 === 0 ? "rgba(200, 165, 92, 0.86)" : "rgba(139, 158, 153, 0.68)";
      context.lineWidth = roller % 4 === 0 ? 2 : 1;
      context.stroke();
      roller += 1;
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

function render(timestamp) {
  const time = timestamp / 1000;
  const deltaTime = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;
  const layout = getMapLayout();
  updateRun(deltaTime, layout);
  context.clearRect(0, 0, width, height);

  drawMapFloor(layout, time);
  drawRelayConveyor(layout, time);

  if (runActive || gameOver) {
    drawRun(time);
  }

  requestAnimationFrame(render);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(render);
