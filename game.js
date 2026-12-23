"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas?.getContext("2d");

if (!(canvas instanceof HTMLCanvasElement) || !context) {
  throw new Error("Unable to initialize the game canvas.");
}

const menuScreen = document.querySelector("#menu-screen");
const activeScreen = document.querySelector("#active-screen");
const menuTitle = document.querySelector("#menu-title");
const startButton = document.querySelector("#start-button");
const backButton = document.querySelector("#back-button");
const gameTitle = document.querySelector("#game-title");
const gameDescription = document.querySelector("#game-description");
const footerMessage = document.querySelector("#footer-message");
const footerStatus = document.querySelector("#footer-status");
const levelCards = document.querySelectorAll("[data-level]");
const levels = {
  "1": {
    title: "Level 1 — First Current",
    description: "Learn the flow. Balance a steady grid as the first power surges roll in.",
  },
  "2": {
    title: "Level 2 — Overload",
    description: "Face a volatile network where cascading surges leave no room for error.",
  },
};
let selectedLevel = "1";

if (
  !menuScreen ||
  !activeScreen ||
  !menuTitle ||
  !startButton ||
  !backButton ||
  !gameTitle ||
  !gameDescription ||
  !footerMessage ||
  !footerStatus ||
  levelCards.length === 0
) {
  throw new Error("Unable to initialize the game interface.");
}

let width = 0;
let height = 0;
let pixelRatio = 1;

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
  const level = levels[selectedLevel];
  menuScreen.hidden = true;
  activeScreen.hidden = false;
  gameTitle.textContent = level.title;
  gameDescription.textContent = level.description;
  footerMessage.textContent = `${level.title} is ready. Hold the line.`;
  footerStatus.textContent = "RUN ACTIVE";
  gameTitle.focus();
});

backButton.addEventListener("click", () => {
  activeScreen.hidden = true;
  menuScreen.hidden = false;
  footerMessage.textContent = "Hold the line. Survive the surge.";
  footerStatus.textContent = "SELECT LEVEL";
  menuTitle.focus();
});

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function drawBeam(x, y, beamWidth, beamHeight) {
  const metal = context.createLinearGradient(0, y, 0, y + beamHeight);
  metal.addColorStop(0, "#394a4f");
  metal.addColorStop(0.22, "#1d2b30");
  metal.addColorStop(0.72, "#111c21");
  metal.addColorStop(1, "#405156");
  context.fillStyle = metal;
  context.fillRect(x, y, beamWidth, beamHeight);
  context.strokeStyle = "rgba(151, 177, 178, 0.2)";
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, beamWidth - 1, beamHeight - 1);

  for (let boltX = x + 12; boltX < x + beamWidth - 8; boltX += 92) {
    context.fillStyle = "#718084";
    context.fillRect(boltX, y + beamHeight / 2 - 1, 3, 3);
    context.fillStyle = "#18252a";
    context.fillRect(boltX + 1, y + beamHeight / 2, 1, 1);
  }
}

function drawPanel(x, y, panelWidth, panelHeight, time, label) {
  const metal = context.createLinearGradient(x, y, x + panelWidth, y + panelHeight);
  metal.addColorStop(0, "#25363b");
  metal.addColorStop(0.18, "#17252a");
  metal.addColorStop(1, "#0b151a");
  context.fillStyle = metal;
  context.fillRect(x, y, panelWidth, panelHeight);
  context.strokeStyle = "#53656a";
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, panelWidth - 1, panelHeight - 1);
  context.strokeStyle = "rgba(150, 176, 178, 0.16)";
  context.strokeRect(x + 4.5, y + 4.5, panelWidth - 9, panelHeight - 9);

  context.fillStyle = "#aababc";
  context.font = "7px monospace";
  context.textAlign = "left";
  context.fillText(label, x + 9, y + 17);
  context.fillStyle = "rgba(121, 144, 148, 0.4)";
  context.fillRect(x + 9, y + 23, panelWidth - 18, 1);

  const indicatorAlpha = 0.5 + Math.sin(time * 2.2) * 0.3;
  context.fillStyle = `rgba(94, 231, 190, ${indicatorAlpha})`;
  context.shadowColor = "#56e1bb";
  context.shadowBlur = 8;
  context.beginPath();
  context.arc(x + panelWidth - 12, y + 14, 2, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  const meterX = x + 10;
  const meterY = y + 34;
  const meterWidth = Math.max(8, panelWidth * 0.34);
  context.fillStyle = "#101a1e";
  context.fillRect(meterX, meterY, meterWidth, panelHeight - 48);
  for (let meter = 0; meter < 5; meter += 1) {
    const segmentY = meterY + 8 + meter * 13;
    context.fillStyle = meter < 3 ? "rgba(91, 216, 181, 0.72)" : "rgba(88, 111, 115, 0.55)";
    context.fillRect(meterX + 3, segmentY, meterWidth - 6, 5);
  }

  const traceX = x + meterWidth + 18;
  const traceWidth = Math.max(6, panelWidth - meterWidth - 29);
  for (let trace = 0; trace < 4; trace += 1) {
    const traceY = meterY + 5 + trace * 19;
    context.fillStyle = "rgba(115, 143, 147, 0.3)";
    context.fillRect(traceX, traceY, traceWidth, 2);
    context.fillStyle = trace === 1 ? "rgba(227, 174, 97, 0.7)" : "rgba(110, 209, 181, 0.55)";
    context.fillRect(traceX, traceY + 5, traceWidth * (0.42 + trace * 0.1), 2);
  }

  for (const boltY of [y + 7, y + panelHeight - 9]) {
    context.fillStyle = "#849396";
    context.fillRect(x + 6, boltY, 2, 2);
    context.fillRect(x + panelWidth - 8, boltY, 2, 2);
  }
}

function drawConduit(startX, endX, y, time, phase) {
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(startX, y);
  context.lineTo(endX, y);
  context.strokeStyle = "#101b20";
  context.lineWidth = 15;
  context.stroke();

  context.strokeStyle = "#405459";
  context.lineWidth = 10;
  context.stroke();
  context.strokeStyle = "#19272c";
  context.lineWidth = 6;
  context.stroke();

  context.beginPath();
  context.moveTo(startX, y - 1);
  context.lineTo(endX, y - 1);
  context.strokeStyle = "rgba(176, 197, 193, 0.24)";
  context.lineWidth = 1;
  context.stroke();

  context.beginPath();
  context.moveTo(startX, y);
  context.lineTo(endX, y);
  context.strokeStyle = "rgba(72, 229, 194, 0.68)";
  context.lineWidth = 2;
  context.shadowColor = "#48e5c2";
  context.shadowBlur = 9;
  context.stroke();
  context.shadowBlur = 0;

  context.beginPath();
  context.moveTo(startX, y);
  context.lineTo(endX, y);
  context.strokeStyle = "rgba(198, 255, 237, 0.7)";
  context.lineWidth = 1;
  context.setLineDash([2, 16]);
  context.lineDashOffset = -time * 34 - phase * 20;
  context.stroke();
  context.setLineDash([]);
  context.lineDashOffset = 0;

  const distance = endX - startX;
  for (let spark = 0; spark < 2; spark += 1) {
    const progress = (time * 0.22 + phase + spark * 0.5) % 1;
    context.fillStyle = "#c0ffef";
    context.shadowColor = "#5effd2";
    context.shadowBlur = 10;
    context.beginPath();
    context.arc(startX + distance * progress, y, 2, 0, Math.PI * 2);
    context.fill();
  }
  context.shadowBlur = 0;
}

function drawReactor(centerX, centerY, radius, time) {
  const pulse = 0.5 + Math.sin(time * 1.6) * 0.12;
  const glow = context.createRadialGradient(centerX, centerY, 8, centerX, centerY, radius * 2.5);
  glow.addColorStop(0, `rgba(68, 221, 185, ${pulse * 0.19})`);
  glow.addColorStop(1, "rgba(68, 221, 185, 0)");
  context.fillStyle = glow;
  context.fillRect(centerX - radius * 2.5, centerY - radius * 2.5, radius * 5, radius * 5);

  context.beginPath();
  context.moveTo(centerX - radius * 0.65, centerY - radius * 0.84);
  context.lineTo(centerX + radius * 0.65, centerY - radius * 0.84);
  context.lineTo(centerX + radius, centerY - radius * 0.35);
  context.lineTo(centerX + radius, centerY + radius * 0.35);
  context.lineTo(centerX + radius * 0.65, centerY + radius * 0.84);
  context.lineTo(centerX - radius * 0.65, centerY + radius * 0.84);
  context.lineTo(centerX - radius, centerY + radius * 0.35);
  context.lineTo(centerX - radius, centerY - radius * 0.35);
  context.closePath();
  const housing = context.createLinearGradient(centerX - radius, centerY - radius, centerX + radius, centerY + radius);
  housing.addColorStop(0, "#526368");
  housing.addColorStop(0.25, "#1d2b30");
  housing.addColorStop(0.75, "#101b20");
  housing.addColorStop(1, "#435459");
  context.fillStyle = housing;
  context.fill();
  context.strokeStyle = "#78898a";
  context.lineWidth = 1;
  context.stroke();

  context.strokeStyle = "rgba(151, 177, 178, 0.32)";
  context.beginPath();
  context.arc(centerX, centerY, radius * 0.73, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "rgba(90, 225, 192, 0.36)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(centerX, centerY, radius * 0.61, time * 0.35, time * 0.35 + Math.PI * 1.35);
  context.stroke();

  for (let tick = 0; tick < 24; tick += 1) {
    const angle = (tick / 24) * Math.PI * 2;
    const innerRadius = radius * (tick % 3 === 0 ? 0.77 : 0.8);
    const outerRadius = radius * 0.86;
    context.beginPath();
    context.moveTo(centerX + Math.cos(angle) * innerRadius, centerY + Math.sin(angle) * innerRadius);
    context.lineTo(centerX + Math.cos(angle) * outerRadius, centerY + Math.sin(angle) * outerRadius);
    context.strokeStyle = tick % 3 === 0 ? "rgba(154, 186, 183, 0.72)" : "rgba(123, 148, 149, 0.35)";
    context.lineWidth = tick % 3 === 0 ? 1.5 : 1;
    context.stroke();
  }

  const core = context.createRadialGradient(centerX - 4, centerY - 5, 1, centerX, centerY, radius * 0.48);
  core.addColorStop(0, "#d5fff1");
  core.addColorStop(0.2, "#70edca");
  core.addColorStop(0.52, "rgba(48, 188, 160, 0.6)");
  core.addColorStop(1, "rgba(31, 95, 88, 0)");
  context.fillStyle = core;
  context.shadowColor = "#50e5bd";
  context.shadowBlur = 18;
  context.beginPath();
  context.arc(centerX, centerY, radius * 0.46, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#e5fff7";
  context.beginPath();
  context.arc(centerX, centerY, 2.5 + pulse, 0, Math.PI * 2);
  context.fill();
}

function render(timestamp) {
  const time = timestamp / 1000;
  context.clearRect(0, 0, width, height);

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#111e24");
  background.addColorStop(0.5, "#0b151a");
  background.addColorStop(1, "#080f14");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const centerY = height / 2;
  const vignette = context.createRadialGradient(centerX, centerY, height * 0.12, centerX, centerY, Math.max(width, height) * 0.72);
  vignette.addColorStop(0, "rgba(17, 48, 49, 0.12)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.38)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(105, 160, 165, 0.045)";
  context.lineWidth = 1;
  const gridSize = 36;
  for (let x = 0; x <= width; x += gridSize) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 0; y <= height; y += gridSize) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  const railX = 22;
  const railWidth = width - railX * 2;
  const beamHeight = Math.max(8, Math.min(14, height * 0.035));
  const topBeamY = 20;
  const bottomBeamY = height - beamHeight - 20;
  drawBeam(railX, topBeamY, railWidth, beamHeight);
  drawBeam(railX, bottomBeamY, railWidth, beamHeight);

  const sideRailWidth = 9;
  const sideRailHeight = bottomBeamY - topBeamY - beamHeight;
  const sideRail = context.createLinearGradient(railX, 0, railX + sideRailWidth, 0);
  sideRail.addColorStop(0, "#111d22");
  sideRail.addColorStop(0.5, "#35464b");
  sideRail.addColorStop(1, "#131f24");
  context.fillStyle = sideRail;
  context.fillRect(railX, topBeamY + beamHeight, sideRailWidth, sideRailHeight);
  context.fillRect(width - railX - sideRailWidth, topBeamY + beamHeight, sideRailWidth, sideRailHeight);

  const panelWidth = Math.min(138, Math.max(56, width * 0.13));
  const panelHeight = Math.min(148, height * 0.42);
  const panelY = centerY - panelHeight / 2;
  const panelInset = 32;
  const leftPanelX = panelInset;
  const rightPanelX = width - panelInset - panelWidth;
  const reactorRadius = Math.min(58, height * 0.14);
  const reactorGap = reactorRadius * 1.06;
  const leftReactorEdge = centerX - reactorGap;
  const rightReactorEdge = centerX + reactorGap;

  drawPanel(leftPanelX, panelY, panelWidth, panelHeight, time, "BUS A / 01");
  drawPanel(rightPanelX, panelY, panelWidth, panelHeight, time, "BUS B / 02");

  const conduitOffsets = [-40, 0, 40];
  conduitOffsets.forEach((offset, index) => {
    const y = centerY + offset;
    const phase = index * 0.17;
    drawConduit(leftPanelX + panelWidth, rightPanelX - panelWidth * 0.52, y, time, phase);
    drawConduit(rightPanelX, leftPanelX + panelWidth + panelWidth * 0.52, y, time, phase + 0.32);
  });

  context.strokeStyle = "rgba(133, 159, 160, 0.2)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(centerX, topBeamY + beamHeight);
  context.lineTo(centerX, centerY - reactorRadius);
  context.moveTo(centerX, centerY + reactorRadius);
  context.lineTo(centerX, bottomBeamY);
  context.stroke();

  drawReactor(centerX, centerY, reactorRadius, time);

  requestAnimationFrame(render);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(render);
