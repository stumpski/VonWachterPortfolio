const canvas = document.querySelector("#signals");
const context = canvas.getContext("2d");
const motionButton = document.querySelector(".motion-control");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const anchors = [
  { x: -.28, y: -.18, color: "115, 166, 255", phase: .12 },
  { x: .01, y: -.27, color: "166, 140, 255", phase: .55 },
  { x: .25, y: .06, color: "197, 131, 255", phase: .36 },
  { x: -.08, y: .23, color: "110, 167, 255", phase: .81 },
  { x: -.34, y: .15, color: "123, 155, 255", phase: .64 }
];

let width = 0;
let height = 0;
let frame = 0;
let paused = false;
let visible = true;
let animationTime = 0;
let previousTime;

function circle(x, y, radius, color, opacity, filled = false) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  if (filled) {
    context.fillStyle = `rgba(${color}, ${opacity})`;
    context.fill();
  } else {
    context.strokeStyle = `rgba(${color}, ${opacity})`;
    context.stroke();
  }
}

function drawScene(seconds) {
  const compact = width < 560;
  const originX = width * (compact ? .76 : .59);
  const originY = height * .51;
  const scale = Math.min(width * 1.05, height);

  context.clearRect(0, 0, width, height);
  context.lineWidth = 1;

  for (let x = 8; x < width; x += 18) {
    for (let y = 8; y < height; y += 18) {
      const distance = Math.hypot(x - originX, (y - originY) * .94);
      const opacity = Math.max(0, 1 - distance / (scale * .9)) * .2;
      circle(x, y, 1, "146, 174, 249", opacity, true);
    }
  }

  for (const ring of [.12, .23, .35, .47]) {
    circle(originX, originY, scale * ring, "144, 157, 247", .15);
  }

  context.setLineDash([3, 6]);
  context.strokeStyle = "#8799f235";
  context.beginPath();
  context.moveTo(originX - scale * .52, originY);
  context.lineTo(originX + scale * .52, originY);
  context.moveTo(originX, originY - scale * .49);
  context.lineTo(originX, originY + scale * .49);
  context.stroke();
  context.setLineDash([]);

  for (const anchor of anchors) {
    const x = originX + anchor.x * scale;
    const y = originY + anchor.y * scale;
    const progress = (seconds * .19 + anchor.phase) % 1;

    context.strokeStyle = `rgba(${anchor.color}, .36)`;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(originX, originY);
    context.stroke();

    circle(x, y, 11, anchor.color, .48);
    circle(x, y, 4, anchor.color, .94, true);
    circle(x, y, 13 + progress * scale * .18, anchor.color, (1 - progress) * .45);
    circle(x, y, 19 + progress * scale * .25, anchor.color, (1 - progress) * .16);
  }

  const centerGlow = context.createRadialGradient(originX, originY, 1, originX, originY, scale * .17);
  centerGlow.addColorStop(0, "#d4bcff90");
  centerGlow.addColorStop(.26, "#a08bff48");
  centerGlow.addColorStop(1, "#9381ff00");
  context.fillStyle = centerGlow;
  context.fillRect(originX - scale * .17, originY - scale * .17, scale * .34, scale * .34);

  circle(originX, originY, 12, "190, 178, 255", .7);
  circle(originX, originY, 5, "226, 220, 255", 1, true);
}

function tick(time) {
  if (previousTime !== undefined) {
    animationTime += Math.min(time - previousTime, 50) / 1000;
  }
  previousTime = time;
  drawScene(animationTime);
  frame = requestAnimationFrame(tick);
}

function updateMotion() {
  cancelAnimationFrame(frame);
  previousTime = undefined;
  motionButton.hidden = reducedMotion.matches;
  motionButton.textContent = paused ? "Play animation" : "Pause animation";
  if (reducedMotion.matches || paused || !visible) {
    drawScene(animationTime);
    return;
  }
  frame = requestAnimationFrame(tick);
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawScene(animationTime);
}

if (context) {
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(canvas);
  reducedMotion.addEventListener("change", updateMotion);
  motionButton.addEventListener("click", () => {
    paused = !paused;
    updateMotion();
  });
  updateMotion();
}
