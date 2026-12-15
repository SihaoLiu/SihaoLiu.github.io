"use strict";

// A sampled surface behind the portrait. Redraw only on resize, theme or pointer input.
const canvas = document.querySelector(".portrait canvas");
const ink = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let offset = 0;
let targetOffset = 0;
let frame = 0;
function drawSurface() {
  frame = 0;
  offset += (targetOffset - offset) * .16;
  if (Math.abs(targetOffset - offset) < .002) offset = targetOffset;
  else scheduleDraw();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 3);
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ink.setTransform(scale, 0, 0, scale, 0, 0);
  ink.clearRect(0, 0, w, h);
  ink.strokeStyle = getComputedStyle(canvas).getPropertyValue("--line");
  ink.fillStyle = ink.strokeStyle;
  const rows = w < 240 ? 20 : 38;
  const cols = 84;
  const paths = [];
  for (let row = 0; row <= rows; row++) {
    const path = [];
    const v = row / rows;
    for (let col = 0; col <= cols; col++) {
      const u = col / cols;
      const x = u + .11 * (v - .5);
      const z = .15 * Math.sin(8 * u - 2.8 * v - 1 + offset) + .055 * Math.sin(14 * u + v * 2 + offset);
      const y = .42 + .31 * v - z * (1 - .4 * v);
      path.push([x * w, y * h]);
    }
    paths.push(path);
  }
  ink.lineWidth = .75;
  ink.globalAlpha = .51;
  ink.beginPath();
  for (const row of paths) {
    ink.moveTo(...row[0]);
    for (const point of row) ink.lineTo(...point);
  }
  ink.stroke();
  ink.globalAlpha = .27;
  ink.beginPath();
  for (let i = 0; i <= cols; i += 2) {
    ink.moveTo(...paths[0][i]);
    for (const row of paths) ink.lineTo(...row[i]);
  }
  ink.stroke();
  ink.globalAlpha = 1;
  for (const [r, c] of [[.25, 10], [.7, 16], [.1, 68], [.62, 74]]) {
    ink.beginPath();
    ink.arc(...paths[Math.round(rows * r)][c], w < 240 ? 1.4 : 2.2, 0, Math.PI * 2);
    ink.fill();
  }
}
function scheduleDraw() {
  if (!frame) frame = requestAnimationFrame(drawSurface);
}
if (ink) {
  if ("ResizeObserver" in window) new ResizeObserver(scheduleDraw).observe(canvas);
  else window.addEventListener("resize", scheduleDraw);
  scheduleDraw();
  new MutationObserver(scheduleDraw).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
  canvas.addEventListener("pointermove", event => {
    if (still.matches || event.pointerType !== "mouse") return;
    targetOffset = (event.offsetX / canvas.clientWidth - .5) * .65;
    scheduleDraw();
  });
  canvas.addEventListener("pointerleave", () => {
    targetOffset = 0;
    scheduleDraw();
  });
}

const figureViewer = document.querySelector(".figure-viewer");
const enlargedFigure = figureViewer.querySelector(".figure-enlarged");
const originalFigure = figureViewer.querySelector(".figure-original");
figureViewer.querySelector(".figure-close").addEventListener("click", () => figureViewer.close());
figureViewer.addEventListener("click", (event) => {
  if (event.target === figureViewer) figureViewer.close();
});
document.addEventListener("click", event => {
  const link = event.target.closest(".source-figure, #ai-usage .work-figure a");
  if (!link || !figureViewer.showModal || !enlargedFigure.replaceChildren) return;
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const project = link.closest("article");
  const illustrated = project.querySelector(".work-figure [data-title]");
  const source = illustrated.querySelector("template");
  figureViewer.querySelector("h2").textContent = illustrated.dataset.title;
  enlargedFigure.replaceChildren((source ? source.content : illustrated.querySelector("svg")).cloneNode(true));
  originalFigure.href = link.href;
  figureViewer.showModal();
});
