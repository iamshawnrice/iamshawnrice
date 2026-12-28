// Draws the worn enamel behind each section, the cards and the Email button, and
// the city.js pictures in the breaks between sections. Their colors and scale are
// custom properties in texture.css. Each drawing depends only on its area's position
// in the page and its size, so it's the same on every visit.
// Without it, those areas keep their plain color.

import { ditherAt, paintCity, paintFence, randomFrom, smooth } from "./city.js";

const SLICE = 8; // milliseconds of drawing before the page gets a turn
const GLITCH_SPACING = 190; // average pixels between glitch lines

const near = new Set();
const waiting = new Set();
let drawing = false;

const pause = () => new Promise((resolve) => setTimeout(resolve));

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
  const dither = ditherAt(x, y);
  if (edge + corner > 0.6 && amount > 0.72 + dither * 0.45) return 3;
  if (edge + corner > 0.35 && amount > 0.42 + dither * 0.45) return 2;
  return amount > 0.14 + dither * 0.5 ? 1 : 0;
}

// Stops whenever its slice is used up, so the page can get a turn.
function* paintWear({ canvas, cell, seed, style, tall }) {
  const { height, width } = canvas;
  const wear = Number(style.getPropertyValue("--wear"));
  const context = canvas.getContext("2d");
  const colors = ["", "--worn-1", "--worn-2", "--worn-3"].map((name) => name && style.getPropertyValue(name));
  const random = randomFrom(seed);
  const { slips, dashes } = glitch(random, width, height, Math.round(tall / GLITCH_SPACING));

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
      yield;
      started = performance.now();
    }
  }
  for (const { x, y, length, color } of dashes) {
    context.fillStyle = style.getPropertyValue(color);
    context.fillRect(x, y, length, 1);
  }
}

async function draw(canvas) {
  const style = getComputedStyle(canvas);
  const cell = Number(style.getPropertyValue("--cell"));
  const width = Math.ceil(canvas.clientWidth / cell);
  const height = Math.ceil(canvas.clientHeight / cell);
  if (!width || !height || (canvas.width === width && canvas.height === height)) return;

  // Work on a copy, so the old drawing stays up until the new one is finished.
  const copy = Object.assign(document.createElement("canvas"), { width, height });
  const { city } = canvas.parentElement.dataset;
  const paint = { city: paintCity, fence: paintFence, texture: paintWear }[canvas.className];
  const steps = paint({ canvas: copy, cell, city, seed: canvases.indexOf(canvas) + 3, style, tall: canvas.clientHeight });
  while (!steps.next().done) {
    await pause();
    // It was resized or scrolled away.
    if (waiting.has(canvas) || !near.has(canvas)) return;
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
    await draw(canvas);
    await pause();
  }
  drawing = false;
}

function request(canvas) {
  if (!near.has(canvas)) return;
  waiting.add(canvas);
  drawWaiting();
}

function addCanvas(area, className) {
  const canvas = Object.assign(document.createElement("canvas"), { className, width: 0, height: 0 });
  canvas.setAttribute("aria-hidden", "true");
  // Never first or last, because site.css styles the first and last parts of a card.
  area.insertBefore(canvas, area.lastElementChild);
  canvases.push(canvas);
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
        for (const canvas of target.querySelectorAll(":scope > canvas")) {
          if (isIntersecting) near.add(canvas);
          else near.delete(canvas);
          request(canvas);
        }
      }
    },
    // One screen ahead, so it's drawn before it scrolls into view.
    { rootMargin: "100% 0px" },
  );

  reachUp();
  const add = (areas, className) => document.querySelectorAll(areas).forEach((area) => addCanvas(area, className));
  add(".section, .has-deck .row, .button", "texture");
  add(".break", "city");
  add(".break", "fence");
  for (const canvas of canvases) {
    sizes.observe(canvas);
    // A city's canvas always fills the screen, so watch its area.
    sightings.observe(canvas.parentElement);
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
