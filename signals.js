const canvas = document.querySelector("#signals");
const context = canvas.getContext("2d");
const motionButton = document.querySelector(".motion-control");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const TAU = Math.PI * 2;
const BPM = 132;
const visualFrameRate = 20;
const palette = {
  ice: "154, 231, 255",
  orchid: "206, 154, 255",
  lime: "211, 245, 170",
  blue: "118, 148, 255"
};

const noteSprites = [
  [
    "  ##  ",
    "  ### ",
    "  #  #",
    "  #  #",
    "###   ",
    "###   "
  ],
  [
    "   #####",
    "   #   #",
    "   #   #",
    "   # ###",
    " ### ###",
    " ###    "
  ]
];

const notes = [
  { x: -.95, y: -.57, size: .048, color: palette.ice, sprite: 0 },
  { x: 1.09, y: -.79, size: .042, color: palette.orchid, sprite: 1 },
  { x: .94, y: .37, size: .054, color: palette.ice, sprite: 0 },
  { x: -.84, y: .61, size: .048, color: palette.lime, sprite: 1 },
  { x: .22, y: -1.08, size: .037, color: palette.orchid, sprite: 0 }
];

const spectrum = [2, 4, 5, 7, 5, 8, 4, 6, 8, 10, 7, 9, 5, 7, 4, 6, 3, 5, 3, 2];

let width = 0;
let height = 0;
let frame = 0;
let paused = false;
let visible = true;
let animationTime = 0;
let previousTime;
let nextGlitchFrame = 6 + Math.floor(Math.random() * 24);
let activeGlitch;

function getGlitch(frame) {
  if (reducedMotion.matches) return null;

  if (frame >= nextGlitchFrame) {
    const duration = 1 + Math.floor(Math.random() * 3);
    const direction = Math.random() < .5 ? -1 : 1;
    activeGlitch = {
      endFrame: frame + duration,
      offset: direction * (3 + Math.floor(Math.random() * 4)),
      slice: Math.random() * .96 - .48
    };
    nextGlitchFrame = activeGlitch.endFrame + 6 + Math.floor(Math.random() * 33);
  }

  return activeGlitch && frame < activeGlitch.endFrame ? activeGlitch : null;
}

function rgba(color, opacity) {
  return "rgba(" + color + ", " + opacity + ")";
}

function tile(x, y, w, h, fill) {
  context.fillStyle = fill;
  context.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawPanel(x, y, w, h, color) {
  tile(x + 5, y + 5, w, h, "#0b0d20aa");
  tile(x, y, w, h, "#111631ed");
  tile(x + 1, y + 1, w - 2, 10, rgba(color, .22));
  tile(x + 5, y + 4, 12, 2, rgba(color, .56));
  tile(x + w - 11, y + 4, 5, 3, rgba(color, .57));
  tile(x + w - 20, y + 4, 5, 3, rgba(color, .31));
  context.strokeStyle = rgba(color, .41);
  context.strokeRect(Math.round(x) + .5, Math.round(y) + .5, w, h);
}

function drawWaveform(x, y, w, h, beats) {
  const columns = 24;
  const cell = w / columns;
  tile(x, y + h / 2, w, 1, rgba(palette.ice, .2));
  for (let column = 0; column < columns; column++) {
    const phase = column / columns * TAU * 2;
    const wave = Math.sin(phase - beats * 1.1) * Math.cos(phase * .55 + beats * .52);
    const level = Math.round(wave * 4);
    const bar = Math.max(2, Math.abs(level) * h / 10);
    const top = y + h / 2 - (level > 0 ? bar : 0);
    tile(x + column * cell, top, Math.max(1, cell - 1), bar, rgba(palette.ice, .7));
  }
}

function drawPixelDisc(x, y, size, beats) {
  const cell = Math.max(2, Math.round(size / 15));
  const rotation = beats * TAU / 16;
  const colors = [palette.ice, palette.blue, palette.orchid, palette.blue, palette.lime, palette.orchid];

  for (let row = -14; row <= 14; row++) {
    for (let column = -14; column <= 14; column++) {
      const distance = Math.hypot(column, row);
      if (distance < 2.4 || distance > 14.5) continue;

      const angle = (Math.atan2(row, column) + TAU * 2 - rotation % TAU) % TAU;
      const band = angle / TAU * colors.length;
      const reflection = Math.floor(band);
      const glint = band - reflection < .3;
      const groove = Math.floor(distance) % 3 === 0;
      const rim = distance >= 13.5 || distance < 3.6;
      const opacity = rim ? .78 : .25 + (groove ? .06 : .16) + (glint ? .32 : 0);
      tile(x + (column - .5) * cell, y + (row - .5) * cell, cell - (groove ? .65 : 0), cell,
        rgba(colors[reflection], opacity));
    }
  }
}

function drawPixelNote(x, y, cell, color, sprite, light) {
  noteSprites[sprite].forEach((row, rowIndex) => {
    for (let column = 0; column < row.length; column++) {
      if (row[column] !== "#") continue;
      const left = x + (column - row.length / 2) * cell;
      const top = y + (rowIndex - 3) * cell;
      tile(left + 2, top + 2, cell, cell, rgba(palette.orchid, .22));
      tile(left, top, cell, cell, rgba(color, light));
    }
  });
}

function drawSpectrum(x, y, radius, beats) {
  const spacing = radius * .105;
  const cell = Math.max(1.3, radius * .024);
  const start = x - (spectrum.length - 1) * spacing / 2;

  spectrum.forEach((level, column) => {
    const phase = beats * (column % 4 === 0 ? 1 : .5) - column * .11;
    const envelope = (1 + Math.cos(TAU * phase)) / 2;
    const active = Math.round(1 + (level - 1) * (.37 + envelope * .63));
    for (let row = 0; row < 10; row++) {
      const color = row < 5 ? palette.ice : palette.orchid;
      context.fillStyle = rgba(color, row < active ? .26 + row * .047 : .058);
      context.fillRect(start + column * spacing, y - row * cell * 1.48, spacing * .68, cell);
    }
  });
}

function drawScene(seconds) {
  context.clearRect(0, 0, width, height);
  if (width === 0 || height === 0) return;

  const compact = width < 560;
  const x = width * (compact ? .65 : .62);
  const y = height * .43;
  const radius = Math.min(width * .23, height * .28);
  if (radius < 36) return;

  const visualFrame = Math.floor(seconds * visualFrameRate);
  const beats = visualFrame / visualFrameRate * BPM / 60;
  const distortion = getGlitch(visualFrame);
  const glitch = distortion?.offset ?? 0;
  const grid = 15;

  const halo = context.createRadialGradient(x, y, radius * .2, x, y, radius * 1.8);
  halo.addColorStop(0, "#7361f544");
  halo.addColorStop(.64, "#5530a424");
  halo.addColorStop(1, "#5530a400");
  context.fillStyle = halo;
  context.fillRect(x - radius * 1.8, y - radius * 1.8, radius * 3.6, radius * 3.6);

  for (let px = 8; px < width; px += grid) {
    for (let py = 8; py < height; py += grid) {
      const distance = Math.hypot(px - x, py - y) / (radius * 1.85);
      if (distance < 1) tile(px, py, 2, 2, rgba(palette.blue, (1 - distance) * .4));
    }
  }

  const rearX = x - radius * 1.28 - glitch;
  const rearY = y - radius * .92;
  const rearW = radius * 1.5;
  const rearH = radius * .65;
  drawPanel(rearX, rearY, rearW, rearH, palette.ice);
  drawWaveform(rearX + radius * .08, rearY + 14, radius * 1.34, rearH - 18, beats);

  const mainX = x - radius * .72;
  const mainY = y - radius * .74;
  const mainW = radius * 1.74;
  const mainH = radius * 1.58;
  drawPanel(mainX, mainY, mainW, mainH, palette.orchid);
  for (let row = 16; row < mainH - 4; row += 5) {
    tile(mainX + 3, mainY + row, mainW - 6, 1, rgba(palette.blue, .09));
  }
  const discX = x + radius * .12;
  const discY = y + radius * .075;
  const discRadius = radius * .68;
  drawPixelDisc(discX, discY, discRadius, beats);
  if (distortion) {
    const sliceY = discY + distortion.slice * discRadius;
    context.save();
    context.beginPath();
    context.rect(discX - discRadius - 12, sliceY, discRadius * 2 + 24, discRadius * .16);
    context.clip();
    context.globalAlpha = .65;
    drawPixelDisc(discX + glitch * 1.6, discY, discRadius, beats);
    context.restore();
  }

  const frontX = x + radius * .49 + glitch;
  const frontY = y + radius * .51;
  const frontW = radius * .93;
  const frontH = radius * .49;
  drawPanel(frontX, frontY, frontW, frontH, palette.blue);
  drawWaveform(frontX + radius * .06, frontY + 13, radius * .81, frontH - 16, beats + 2);

  // Offset strips suggest a digital signal breaking up at the panel edges.
  for (let strip = 0; strip < 9; strip++) {
    const side = strip % 2 === 0 ? -1 : 1;
    const offset = Math.round(Math.sin(beats * .54 + strip) * 3) * 2 + side * glitch;
    const length = radius * (.08 + strip % 4 * .038);
    const left = x + side * radius * (.65 + strip % 3 * .17) + offset;
    const top = y + radius * (-.71 + strip * .18);
    const color = strip % 3 === 0 ? palette.ice : palette.orchid;
    tile(left, top, length, 2 + strip % 3, rgba(color, .2 + strip % 4 * .095));
  }

  for (const [index, note] of notes.entries()) {
    const drift = Math.round(Math.sin(beats * .52 + index * 1.3) * 2) * 2;
    const cell = Math.max(2, Math.round(radius * note.size));
    drawPixelNote(x + radius * note.x + drift, y + radius * note.y - drift, cell,
      note.color, note.sprite, .84);
  }

  drawSpectrum(x, y + radius * 1.63, radius, beats);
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
