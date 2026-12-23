"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas?.getContext("2d");

if (!(canvas instanceof HTMLCanvasElement) || !context) {
  throw new Error("Unable to initialize the game canvas.");
}

let width = 0;
let height = 0;
let pixelRatio = 1;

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
