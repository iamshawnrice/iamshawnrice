// Draws the pictures between sections: a rusty painted fence with a city behind it.
// texture.css has the colors. Sizes are in cells.

const MESH = 20; // cells from one diamond of the fence to the next
const WIRE = 3;
const POSTS = 130; // cells from one post to the next
const CURB = 24; // height of the brick wall along the bottom

// An ordered dither, for pixelated edges.
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => step / 16);

const ease = (t) => t * t * (3 - 2 * t);

export const ditherAt = (x, y) => DITHER[(y & 3) * 4 + (x & 3)];

// Returns a repeatable number from 0 to 1 for each pair of whole numbers.
export function randomFrom(seed) {
  return (x, y) => {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1274126177) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
}

export function smooth(random, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = ease(x - left);
  const down = ease(y - top);
  const upper = random(left, top) * (1 - across) + random(left + 1, top) * across;
  const lower = random(left, top + 1) * (1 - across) + random(left + 1, top + 1) * across;
  return upper * (1 - down) + lower * down;
}

function sketch({ height, width }, style) {
  const image = new ImageData(width, height);
  const cells = new Uint32Array(image.data.buffer);
  const colors = {};

  // Turns #aabbcc into the number a cell holds, 0xffccbbaa.
  const color = (name) =>
    (colors[name] ??= parseInt(style.getPropertyValue(`--${name}`).trim().replace(/#(..)(..)(..)/, "ff$3$2$1"), 16));
  const dot = (x, y, name) => {
    if (x >= 0 && x < width && y >= 0 && y < height) cells[y * width + x] = color(name);
  };
  const box = (x, y, w, h, name) => {
    const bottom = Math.min(height, y + h);
    for (let row = Math.max(0, y); row < bottom; row += 1) {
      cells.fill(color(name), row * width + Math.max(0, x), row * width + Math.min(width, x + w));
    }
  };
  return { box, dot, height, image, width };
}

function drawSky({ dot, box, width, height }, random) {
  const horizon = height * 0.7;
  box(0, 0, width, height, "sky-2");
  for (let y = 0; y < horizon; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cloud = smooth(random, x / 38, y / 9) * 0.7 + smooth(random, x / 11, y / 4) * 0.3;
      if (cloud > 0.56 + ditherAt(x, y) * 0.16) dot(x, y, "cloud");
      else if (1 - y / horizon > ditherAt(x, y)) dot(x, y, "sky-1");
    }
  }
}

// Fills the width with buildings, or anything else. Wall colors take turns.
function row(width, random, line, [least, most], build) {
  let x = -Math.floor(random(line, 0) * least);
  for (let index = 0; x < width; index += 1) {
    const w = Math.floor(least + random(line, index * 2 + 1) * (most - least));
    build(x, w, (key) => random(line * 100 + index, key), `wall-${1 + ((index * 2) % 5)}`);
    x += w;
  }
}

// A wall with a lighter top edge, and rows of windows down to the street.
function drawBuilding({ box }, x, w, roof, street, pick, wall, { size: [wide, tall], gap, storey, lit, shutters }, detail) {
  box(x, roof, w, street - roof, wall);
  box(x + w - 2, roof, 2, street - roof, "shade");
  box(x, roof, w, 2, "trim");
  const count = Math.floor((w - 4) / gap);
  const start = x + ((w - count * gap + gap - wide) >> 1);
  for (let floor = 0, y = roof + 6; y + tall < street; floor += 1, y += storey) {
    for (let index = 0; index < count; index += 1) {
      const left = start + index * gap;
      if (shutters) box(left - 3, y, wide + 6, tall, "leaf-dark");
      box(left - 1, y - 1, wide + 2, tall + 2, "trim");
      box(left, y, wide, tall, pick(floor * 20 + index + 30) < lit ? "lit" : "glass");
    }
    detail?.(y, floor);
  }
}

function drawRailing({ box }, x, y, w) {
  for (let bar = x; bar < x + w; bar += 2) box(bar, y, 1, 7, "iron");
}

// A palm that leans a little, with fronds that droop to each side.
function drawPalm({ box }, x, street, tall) {
  for (let y = 0; y < tall; y += 1) box(x + ((y * y) >> 9), street - tall + y, 3, 1, "trunk");
  for (const [reach, lift, droop] of [[13, 0.9, 11], [15, 0.4, 14]]) {
    for (let step = -reach; step <= reach; step += 1) {
      box(x + 1 + step, street - tall - Math.round(Math.abs(step) * lift - (step * step) / droop), 1, 3, "leaf");
    }
  }
}

const cities = {
  // Walk-ups with fire escapes and water towers, below the Brooklyn Bridge.
  brooklyn(art, random, top, street) {
    const { box, width } = art;
    const deck = top - 4;
    for (let tower = (width >> 1) % 200; tower < width + 100; tower += 200) {
      for (let x = -100; x < 100; x += 1) {
        const cable = deck - 4 - Math.round((1 - Math.abs(x) / 100) ** 2 * 38);
        box(tower + x, cable, 1, x % 5 ? 2 : deck - cable, "iron");
      }
      // Two pointed arches between three piers.
      for (let x = 0; x < 29; x += 1) {
        const bay = x % 12;
        box(tower + x - 14, deck - 46, 1, bay < 5 ? street : 12 + Math.abs(bay - 8) * 2, "stone");
      }
    }
    box(0, deck, width, 4, "iron");
    row(width, random, 3, [44, 64], (x, w, pick, wall) => {
      const roof = street - 23 * (Math.round((street - top) / 23) - (pick(2) < 0.6 ? 2 : 1));
      if (pick(4) < 0.6) {
        const tank = x + 8 + Math.floor(pick(3) * (w - 30));
        for (const leg of [1, 6, 11]) box(tank + leg, roof - 11, 1, 11, "iron");
        box(tank, roof - 25, 13, 14, "tank");
        for (let y = 0; y < 6; y += 1) box(tank - 1 + y, roof - 26 - y, 15 - y * 2, 1, "roof");
      }
      const ladder = x + ((w - 27) >> 1);
      drawBuilding(art, x, w, roof, street, pick, wall, { size: [7, 11], gap: 13, storey: 23, lit: 0.18 }, (y, floor) => {
        drawRailing(art, ladder, y + 7, 27);
        for (let step = 0; step < 16; step += 1) box(ladder + (floor % 2 ? 21 - step : 4 + step), y + 14 + step, 2, 1, "iron");
      });
      box(x, roof - 3, w, 4, "trim");
    });
  },

  // Downtown under the Chugach Mountains, with snow, spruces and northern lights.
  anchorage(art, random, top, street) {
    const { box, width } = art;
    const ridge = (x) => Math.floor(top - 34 + smooth(random, x / 34, 1) * 56 + smooth(random, x / 9, 2) * 16);
    for (let x = 0; x < width; x += 1) {
      const y = ridge(x);
      box(x, y, 1, street - y, "far");
      box(x, y, 1, 12 + Math.floor(random(x >> 1, 3) * 16), ridge(x + 3) > y ? "snow" : "snow-dark");
    }
    row(width, random, 4, [28, 54], (x, w, pick, wall) => {
      const roof = street - Math.floor((street - top) * (0.3 + pick(2) * 0.5));
      drawBuilding(art, x, w - 4, roof, street, pick, wall, { size: [6, 5], gap: 9, storey: 10, lit: 0.35 });
      box(x, roof - 2, w - 4, 3, "snow");
    });
    row(width, random, 5, [12, 34], (x, w) => {
      for (let y = 0; y < w + 8; y += 1) {
        const half = (y % 8) + (y >> 3);
        box(x - half, street - w - 8 + y, half * 2 + 1, 1, y % 8 < 2 ? "snow" : "leaf");
      }
    });
  },

  // Downtown, across Lake Eola with its fountain and swan boats.
  orlando(art, random, top, street) {
    const { box, width } = art;
    const shore = street - 32;
    row(width, random, 6, [20, 42], (x, w, pick, wall) => {
      const roof = top - 24 + Math.floor(pick(2) * 60);
      if (roof < top) for (let y = 0; y < w; y += 1) box(x + (y >> 1), roof - y, w - 2 - y, 1, "roof");
      drawBuilding(art, x, w - 2, roof, shore, pick, wall, { size: [3, 4], gap: 6, storey: 7, lit: 0.3 });
    });
    row(width, random, 9, [48, 90], (x, w) => drawPalm(art, x, shore, w >> 1));
    box(0, shore, width, 32, "water");
    for (let y = shore; y < street; y += 5) row(width, random, y, [9, 40], (x, w) => box(x, y, w >> 1, 1, "shine"));
    row(width, random, 5, [40, 80], (x) => {
      box(x, shore + 15, 11, 5, "trim");
      box(x, shore + 8, 2, 8, "trim");
    });
    for (let y = 0; y < 34; y += 1) {
      const half = (y * y) >> 6;
      box((width >> 1) - half, shore - 22 + y, half * 2 + 1, 1, y < 30 ? "trim" : "roof");
    }
  },

  // Rainbow Row, with church steeples behind and palmettos in front.
  charleston(art, random, top, street) {
    const { box, width } = art;
    for (let steeple = (width >> 1) % 150; steeple < width; steeple += 150) {
      for (let y = 0; y < street; y += 1) {
        const half = y < 32 ? y >> 3 : 6 + ((y - 32) >> 4) * 2;
        box(steeple - half - 1, top - 40 + y, half * 2 + 2, 1, y < 32 ? "roof" : "shade");
        if (y > 32 && y % 16) box(steeple - half, top - 40 + y, half * 2, 1, "trim");
      }
    }
    row(width, random, 8, [30, 46], (x, w, pick, wall) => {
      const roof = street - 25 * (Math.round((street - top) / 25) - (pick(2) < 0.6 ? 2 : 1));
      for (let y = 0; y < 13; y += 1) box(x + 13 - y, roof - 13 + y, w - 26 + y * 2, 1, "roof");
      box(x + 6, roof - 18, 6, 14, "brick");
      drawBuilding(art, x, w, roof, street, pick, wall, { size: [7, 13], gap: 15, storey: 25, lit: 0.12, shutters: true }, (y, floor) => {
        if (floor === 1) drawRailing(art, x + 3, y + 9, w - 6);
      });
    });
    row(width, random, 9, [48, 90], (x, w) => drawPalm(art, x, street, (w >> 1) + 8));
  },
};

// Parked cars, then the brick wall that hides their wheels.
function drawStreet({ box, width }, random, street) {
  box(0, street, width, CURB, "shade");
  row(width, random, 7, [46, 84], (x, _, pick) => {
    const paint = pick(1) < 0.6 ? "car" : "awning";
    for (let step = 0; step < 7; step += 1) box(x + 8 - step, street - 10 + step, 18 + step * 2, 1, paint);
    box(x + 7, street - 8, 20, 5, "glass");
    box(x, street - 3, 37, 9, paint);
  });
  box(0, street + 3, width, 3, "coping");
  box(0, street + 6, width, CURB, "brick");
}

function drawPosts({ box, dot, width, height }, random) {
  for (let left = (width >> 2) % POSTS; left < width; left += POSTS) {
    box(left, 0, 7, height, "paint-2");
    box(left + 5, 0, 2, height, "paint-3");
    for (let y = 0; y < height; y += 1) {
      for (let x = left; x < left + 5; x += 1) {
        const worn = smooth(random, x / 3, y / 11) + ditherAt(x, y) * 0.3;
        if (worn > 1.12) dot(x, y, "rust-1");
      }
    }
  }
}

// Puts the city out of focus, by averaging cells that are a step apart.
function blur({ data }, step) {
  const sharp = data.slice();
  for (let at = step; at < data.length - step; at += 1) data[at] = (sharp[at - step] + sharp[at] + sharp[at + step]) / 3;
}

const wrap = (value) => ((value % MESH) + MESH) % MESH;

// Two sets of slanting wires that cross over and under. Rust starts at crossings.
function drawMesh({ dot, width, height }, random) {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const down = wrap(x - y);
      const up = wrap(x + y);
      // Each wire bends a little between crossings.
      const bent = (along) => (along > 7 && along < 16 ? 1 : 0);
      const falling = wrap(down - bent(up));
      const rising = wrap(up - bent(down));
      if (falling >= WIRE && rising >= WIRE) continue;

      // Which wire is on top swaps at every crossing.
      const fallingOnTop = (Math.floor((x - y) / MESH) + Math.floor((x + y) / MESH)) % 2 === 0;
      const showsFalling = falling < WIRE && (rising >= WIRE || fallingOnTop);
      const across = showsFalling ? WIRE - 1 - falling : rising;
      const along = showsFalling ? up : down;
      const fromCrossing = Math.min(Math.abs(along - 1), MESH + 1 - along);

      const worn =
        smooth(random, x / 17, y / 21) * 0.6 +
        smooth(random, x / 4, y / 4) * 0.4 +
        Math.max(0, 5 - fromCrossing) * 0.045 +
        across * 0.03 -
        ditherAt(x, y) * 0.12;
      const rust = worn > 0.91 ? 3 : worn > 0.87 ? 2 : 1;
      dot(x, y, worn > 0.85 ? `rust-${rust}` : `paint-${across + 1}`);
    }
  }
}

// Stops after each step, so the page can get a turn.
export function* paintCity({ canvas, city, seed, style }) {
  const art = sketch(canvas, style);
  const random = randomFrom(seed);
  const street = canvas.height - CURB;
  const top = Math.floor(canvas.height * 0.34);

  drawSky(art, random);
  yield;
  cities[city](art, random, top, street);
  drawStreet(art, random, street);
  for (const step of [4, canvas.width * 4]) {
    yield;
    blur(art.image, step);
  }
  canvas.getContext("2d").putImageData(art.image, 0, 0);
}

export function* paintFence({ canvas, seed, style }) {
  const art = sketch(canvas, style);
  const random = randomFrom(seed);
  drawPosts(art, random);
  yield;
  drawMesh(art, random);
  canvas.getContext("2d").putImageData(art.image, 0, 0);
}
