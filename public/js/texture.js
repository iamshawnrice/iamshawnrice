// Draws the worn enamel behind each section, the cards and the Email button. Its
// colors and scale are custom properties in texture.css. The pattern depends only on
// an area's position in the page and its size, so it's the same on every visit.
// Without this script, those areas keep their plain color.

const SLICE = 8; // milliseconds of drawing before the page gets a turn
const GLITCH_SPACING = 190; // average pixels between glitch lines
// An ordered dither, which gives the wear its pixelated edges.
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => step / 16);

const near = new Set();
const waiting = new Set();
let drawing = false;

const pause = () => new Promise((resolve) => setTimeout(resolve));
const ease = (t) => t * t * (3 - 2 * t);

// Returns a repeatable number from 0 to 1 for each pair of whole numbers.
function randomFrom(seed) {
  return (x, y) => {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1274126177) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
}

function smooth(random, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = ease(x - left);
  const down = ease(y - top);
  const upper = random(left, top) * (1 - across) + random(left + 1, top) * across;
  const lower = random(left, top + 1) * (1 - across) + random(left + 1, top + 1) * across;
  return upper * (1 - down) + lower * down;
}

// Glitch lines slip a few rows sideways, and leave short dashes in the margin.
function glitch(random, width, height, count) {
  const slips = new Int16Array(height);
  const dashes = [];
  const margin = Math.max(5, width * 0.045);
  for (let line = 0; line < count; line += 1) {
    const top = Math.floor(random(line, 901) * height);
    slips.fill(Math.round((random(line, 903) - 0.5) * 70), top, top + 1 + Math.floor(random(line, 902) * 4));

    const onLeft = random(line, 904) < 0.5;
    const rows = 1 + Math.floor(random(line, 905) * 4);
    for (let row = 0; row < rows; row += 1) {
      const key = line * 9 + row;
      const length = 2 + Math.floor(random(key, 906) * (margin - 2));
      const inset = Math.floor(random(key, 907) * (margin - length));
      const shade = random(key, 908);
      dashes.push({
        x: onLeft ? inset : width - inset - length,
        y: top + row,
        length,
        color: shade < 0.3 ? "--glitch" : shade < 0.6 ? "--worn-2" : "--worn-1",
      });
    }
  }
  return { slips, dashes };
}

// Which of the three worn colors a cell gets, or 0 for none. Wear gathers at the
// edges, and most of all in the corners.
function wearAt(random, x, y, slip, fromSide, fromEnd, wear) {
  const slid = x + slip;
  const noise =
    smooth(random, slid / 13, y / 34) * 0.55 +
    smooth(random, slid / 5, y / 9) * 0.3 +
    smooth(random, slid / 2, y / 2) * 0.15;
  const edge = Math.exp(-Math.min(fromSide, fromEnd) / (14 * wear));
  const corner = Math.exp(-Math.hypot(fromSide, fromEnd) / (70 * wear));
  const amount = (noise - 0.5) * 1.5 + edge * 0.36 + corner * 0.62;
  const dither = DITHER[(y & 3) * 4 + (x & 3)];
  if (edge + corner > 0.6 && amount > 0.72 + dither * 0.45) return 3;
  if (edge + corner > 0.35 && amount > 0.42 + dither * 0.45) return 2;
  return amount > 0.14 + dither * 0.5 ? 1 : 0;
}

async function draw(canvas, seed) {
  const style = getComputedStyle(canvas);
  const cell = Number(style.getPropertyValue("--cell"));
  const wear = Number(style.getPropertyValue("--wear"));
  const width = Math.ceil(canvas.clientWidth / cell);
  const height = Math.ceil(canvas.clientHeight / cell);
  if (!width || !height || (canvas.width === width && canvas.height === height)) return;

  // Work on a copy, so the old texture stays up until the new one is finished.
  const copy = Object.assign(document.createElement("canvas"), { width, height });
  const context = copy.getContext("2d");
  const colors = ["", "--worn-1", "--worn-2", "--worn-3"].map((name) => name && style.getPropertyValue(name));
  const random = randomFrom(seed + 3);
  const { slips, dashes } = glitch(random, width, height, Math.round(canvas.clientHeight / GLITCH_SPACING));

  let started = performance.now();
  for (let y = 0; y < height; y += 1) {
    const fromEnd = Math.min(y, height - 1 - y) * cell;
    // Neighbors often match, so paint each run of one color together.
    let from = 0;
    let color = 0;
    for (let x = 0; x <= width; x += 1) {
      const fromSide = Math.min(x, width - 1 - x) * cell;
      const next = x < width ? wearAt(random, x, y, slips[y], fromSide, fromEnd, wear) : 0;
      if (next === color) continue;
      if (color) {
        context.fillStyle = colors[color];
        context.fillRect(from, y, x - from, 1);
      }
      from = x;
      color = next;
    }

    if (performance.now() - started > SLICE) {
      await pause();
      // It was resized or scrolled away, so this copy is no use.
      if (waiting.has(canvas) || !near.has(canvas)) return;
      started = performance.now();
    }
  }
  for (const { x, y, length, color } of dashes) {
    context.fillStyle = style.getPropertyValue(color);
    context.fillRect(x, y, length, 1);
  }

  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(copy, 0, 0);
}

async function drawWaiting() {
  if (drawing) return;
  drawing = true;
  // A canvas that is added again while this runs gets another turn.
  for (const canvas of waiting) {
    waiting.delete(canvas);
    await draw(canvas, canvases.indexOf(canvas));
    await pause();
  }
  drawing = false;
}

function request(canvas) {
  if (!near.has(canvas)) return;
  waiting.add(canvas);
  drawWaiting();
}

function addCanvas(area) {
  const canvas = Object.assign(document.createElement("canvas"), { className: "texture", width: 0, height: 0 });
  canvas.setAttribute("aria-hidden", "true");
  // Never first or last, because site.css styles the first and last parts of a card.
  area.insertBefore(canvas, area.lastElementChild);
  return canvas;
}

const canvases = [];

function start() {
  // The first section's texture also covers the header above it.
  const first = document.querySelector(".section");
  const reachUp = () => first.style.setProperty("--above", `${first.offsetTop}px`);

  const sizes = new ResizeObserver((changes) => {
    reachUp();
    for (const { target } of changes) request(target);
  });
  const sightings = new IntersectionObserver(
    (changes) => {
      for (const { isIntersecting, target } of changes) {
        if (isIntersecting) near.add(target);
        else near.delete(target);
        request(target);
      }
    },
    // One screen ahead, so it's drawn before it scrolls into view.
    { rootMargin: "100% 0px" },
  );

  reachUp();
  canvases.push(...[...document.querySelectorAll(".section, .has-deck .row, .button")].map(addCanvas));
  for (const canvas of canvases) {
    sizes.observe(canvas);
    sightings.observe(canvas);
  }
}

// The page imports this once it has loaded. The styles come from here too, so
// they never hold up the first paint. If they don't arrive, nothing is drawn.
document.head.append(
  Object.assign(document.createElement("link"), {
    rel: "stylesheet",
    href: new URL("../css/texture.css", import.meta.url).href,
    onload: start,
  }),
);
