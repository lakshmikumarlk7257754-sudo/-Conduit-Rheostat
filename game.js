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

function render(timestamp) {
  const time = timestamp / 1000;
  context.clearRect(0, 0, width, height);

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#0c171d");
  background.addColorStop(1, "#091116");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(105, 160, 165, 0.075)";
  context.lineWidth = 1;
  const gridSize = 40;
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

  const centerX = width / 2;
  const centerY = height / 2;
  const pulse = 0.5 + Math.sin(time * 1.6) * 0.12;
  const glow = context.createRadialGradient(centerX, centerY, 8, centerX, centerY, 150);
  glow.addColorStop(0, `rgba(68, 221, 185, ${pulse * 0.14})`);
  glow.addColorStop(1, "rgba(68, 221, 185, 0)");
  context.fillStyle = glow;
  context.fillRect(centerX - 150, centerY - 150, 300, 300);

  context.strokeStyle = "rgba(86, 207, 180, 0.18)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(centerX, centerY, 48 + Math.sin(time * 1.6) * 3, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = "#73e4c4";
  context.shadowColor = "#4dd6b2";
  context.shadowBlur = 18;
  context.beginPath();
  context.arc(centerX, centerY, 3, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  requestAnimationFrame(render);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(render);
