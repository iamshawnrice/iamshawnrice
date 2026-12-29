// Draws the pictures between sections: a city, seen through a rusty painted fence.
// texture.css has the colors. Sizes are in cells.

const MESH = 20; // cells from one diamond of the fence to the next
const POSTS = 130; // cells from one post to the next
const CURB = 30; // height of the street

// An ordered dither, for pixelated edges.
const DITHER = [..."082ac4e63b19f7d5"].map((step) => parseInt(step, 16) / 16);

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

function sketch({ height, width }, style, random) {
  const image = new ImageData(width, height);
  const { data } = image;

  // Amount is opacity, or a function that returns it.
  const box = (x, y, w, h, name, amount = 1) => {
    [x, y, w, h] = [x, y, w, h].map(Math.round);
    const paint = `${style.getPropertyValue(`--${name}`)}ff`.match(/\w\w/g).map((part) => parseInt(part, 16));
    for (let row = Math.max(0, y); row < Math.min(height, y + h); row += 1) {
      for (let column = Math.max(0, x); column < Math.min(width, x + w); column += 1) {
        const share = Math.floor((amount.call ? amount(column - x, row - y) : amount) * 4 + ditherAt(column, row)) / 4;
        if (share <= 0) continue;
        const at = (row * width + column) * 4;
        for (let part = 0; part < 4; part += 1) data[at + part] += (paint[part] - data[at + part]) * Math.min(1, share);
      }
    }
  };

  const ball = (x, y, rx, ry, name, rough = 0) =>
    box(x - rx, y - ry, rx * 2 + 1, ry * 2 + 1, name, (c, r) =>
      Math.hypot(c / rx - 1, r / ry - 1) + rough * random(c >> 1, r >> 1) < 1.04,
    );

  const wall = (x, y, w, h, name) => {
    box(x, y, w, h, name);
    box(x, y, w, h, "light", (c) => 0.3 - Math.abs(c / w - 0.3));
    box(x, y, w, h, "shade", (c) => c / w - 0.6);
    box(x, y, w, 2, "light", 0.5);
  };

  const pane = (x, y, w, h, glass = "glass") => {
    box(x - 2, y - 2, w + 4, h + 4, "light", 0.5);
    box(x, y, w, h, glass);
    box(x, y, w, h, "sky-2", (c, r) => (c + r < h * 0.7 ? 0.5 : 0));
    box(x, y + h / 2, w, 1, "light");
    box(x - 3, y + h + 1, w + 6, 2, "light");
  };

  const cornice = (x, y, w, name) => {
    box(x, y, w, 6, "shade", (_, r) => 0.7 - r / 8);
    box(x - 1, y - 9, w + 2, 9, name);
    box(x, y - 5, w, 5, "shade", (c) => (c % 6 < 3 ? 0.5 : 0));
  };

  const shop = (x, street, w, sign) => {
    box(x, street - 23, w, 23, sign);
    box(x + 3, street - 22, w - 6, 18, "lit", (c, r) => (c % 17 < 14 ? 1 - r / 30 : 0));
    box(x - 1, street - 31, w + 2, 8, "light");
    box(x - 1, street - 31, w + 2, 8, sign, (c) => (c % 8 < 4));
  };

  const tree = (x, street, tall, size, fronds) => {
    box(x - 2, street - tall, 5, tall, "trunk");
    ["leaf-dark", "leaf", "leaf-light"].forEach((name, index) => {
      const part = 1 - index * 0.25;
      const up = index * 0.2;
      const reach = size * part;
      if (!fronds) ball(x - up * size * 0.6, street - tall - up * size, reach, reach * 0.8, name, 0.6);
      else box(x - reach, street - tall - reach, reach * 2, reach * 2, name, (c, r) =>
        Math.hypot(c - reach, r - reach) < reach * (0.5 + 0.5 * Math.abs(Math.sin(Math.atan2(r - reach, c - reach) * 7))),
      );
    });
  };

  // Fills the width, and stops after each one.
  function* row(line, least, most, build) {
    let x = -Math.floor(random(line, 0) * least);
    for (let index = 0; x < width; index += 1) {
      const w = Math.floor(least + random(line, index * 2 + 1) * (most - least));
      build(x, w, (key) => random(line * 100 + index, key), index, `wall-${1 + (index % 5)}`);
      x += w;
      yield;
    }
  }

  return { ball, box, cornice, height, image, pane, row, shop, tree, wall, width };
}

// Each city is drawn from the back to the front.
const cities = {
  *brooklyn({ ball, box, cornice, pane, row, tree, wall }, random, top, street) {
    yield* row(3, 68, 84, (x, w, pick, index, paint) => {
      const door = street - 14;
      const roof = door - 46 * Math.max(1, Math.round((street - top) / 46 - pick(2))) - pick(4) * 12;
      const bay = w * 0.6;
      const left = index % 2 ? x + w - bay : x;
      const middle = (index % 2 ? x : x + bay) + w * 0.2;
      box(x, roof, w, street, paint);
      wall(left, roof, bay, street, paint);
      for (let y = door - 46; y > roof - 9; y -= 46) {
        box(x, y, w, 7, "light", 0.25);
        box(x, y + 1, w, 5, "shade", (c, r) => (((c % 10) - 5) ** 2 + r * r * 3) % 11 < 4 ? 0.5 : 0);
        for (const at of [left + 6, left + bay - 19, middle - 6]) pane(at, y + 13, 13, 24, pick(y + at) < 0.4 ? "lit" : "glass");
        if (pick(y) < 0.4) box(left + 5, y + 29, 15, 9, "light");
      }
      cornice(x, roof, w, "roof");
      box(left + 4, door - 34, bay - 8, 25, "roof", (c, r) => (c % 4 && r % 12 ? 0 : 1));
      ball(middle, door - 34, 13, 9, "light");
      box(middle - 10, door - 34, 21, 34, "light");
      box(middle - 7, door - 32, 15, 32, "door");
      box(middle - 14, door, 29, 14, paint);
      box(middle - 14, door, 29, 14, "light", (c, r) => (c < 4 || c > 24 || r % 3 < 1 ? 0.5 : 0));
      ball(middle - 13, door - 3, 5, 4, "flower", 0.6);
      ball(left + 22, street - 4, 17, 8, "leaf", 0.6);
    });
    yield* row(9, 130, 210, (x, w, pick) => tree(x, street + 4, 76 + pick(1) * 30, 34));
  },

  *anchorage({ ball, box, pane, row, shop, wall, width }, random, top, street) {
    const ridge = Array.from({ length: width + 4 }, (_, x) => top - 44 + smooth(random, x / 60, 1) * 80 + smooth(random, x / 16, 2) * 26);
    box(0, 0, width, street, "far", (x, y) => (y > ridge[x]));
    yield;
    box(0, 0, width, street, "light", (x, y) => {
      const deep = y - ridge[x];
      return deep > 0 ? (ridge[x + 4] < ridge[x] ? 0 : 0.4) - deep / 55 + smooth(random, (x + deep) / 5, y / 11) * 1.4 : 0;
    });
    yield* row(4, 54, 96, (x, w, pick, index, paint) => {
      const roof = street - 52 - Math.ceil(pick(2) * 3) * 20;
      wall(x, roof, w, street, paint);
      for (let y = roof + 7; y < street - 34; y += 20) {
        pane(x + 5, y, w - 10, 11);
        box(x + 5, y, w - 10, 11, paint, (c) => (c % 9 < 2));
      }
      shop(x, street, w, index % 2 ? "sign" : "teal");
    });
    for (let x = (width >> 1) % 320; x < width + 70; x += 320) {
      for (const [left, w, tall] of [[-62, 124, 82], [-26, 60, 124]]) wall(x + left, street - tall, w, tall, "wall-1");
      for (const left of [-54, -40, 42]) pane(x + left, street - 66, 7, 17);
      shop(x - 64, street, 128, "sign");
      box(x - 8, street - 138, 17, 103, "sign");
      ball(x, street - 132, 13, 13, "sign");
      // The letters' rows of dots, in base 32.
      ["6aiv2", "ehvhh", "hhha4", "vgugv", "hpljh", "hhhhe", "vgugv"].forEach((letter, index) =>
        box(x - 5, street - 137 + index * 14, 10, 10, "light", (c, r) => (parseInt(letter[r >> 1], 32) >> (4 - (c >> 1))) & 1),
      );
      box(x - 110, top - 30, 2, street, "light");
      box(x - 108, top - 28, 24, 13, "sign");
      box(x - 108, top - 28, 24, 13, "light", (_, r) => r % 2);
      box(x - 108, top - 28, 10, 7, "teal");
    }
  },

  *orlando({ ball, box, height, image, row, tree, wall, width }, random, top) {
    const shore = Math.round(height * 0.62);
    yield* row(6, 42, 62, (x, w, pick, index, paint) => {
      const kind = index % 5;
      const tall = (shore - top * 0.4) * [0.8, 0.6, 1, 0.3, 0.7][kind];
      const roof = shore - tall;
      if (kind === 1) box(x, roof - 13, w - 4, 13, "shell", (c, r) => (Math.abs((c % 16) - 8) < r / 2));
      if (kind === 2) {
        ball(x + w / 2 - 2, roof, w / 2 - 3, 9, "teal");
        box(x + w / 2 - 2, roof - 24, 1, 20, "light");
        box(x - 12, shore - tall * 0.4, w + 20, tall, "teal");
      }
      wall(x, roof, w - 4, tall, paint);
      box(x, roof + 4, w - 4, tall, "glass", (c, r) =>
        [c % 7 < 4 && r % 7 < 4, c % 6 < 3 && r % 6 < 4, r % 5, c % 9 < 4 && r % 9 < 4, r % 7 < 3][kind] ? 0.75 : 0,
      );
    });
    yield* row(8, 12, 26, (x, w, pick, index) => ball(x, shore - 5, w * 0.7, 8 + pick(1) * 9, ["leaf", "rust", "leaf-dark"][index % 3], 0.6));
    yield* row(9, 34, 80, (x, w) => tree(x, shore, 18 + w / 5, 12, true));
    for (let x = (width >> 1) % 300; x < width + 40; x += 300) {
      for (let rib = 0; rib < 14; rib += 1) ball(x + 18 - rib * 3.5, shore, 20 - rib / 2, 31 - rib * 1.5, rib % 2 ? "shell" : "light");
    }

    // Repeat what's above the lake, upside down.
    const cells = new Uint32Array(image.data.buffer);
    for (let at = shore * width; at < cells.length; at += 1) {
      const deep = Math.floor(at / width) - shore;
      cells[at] = cells[at - (deep * 2 + 1) * width + Math.round((smooth(random, (at % width) / 30, deep / 2) - 0.5) * (3 + deep / 6))];
    }
    yield;
    box(0, shore, width, height, "water", (_, y) => 0.3 + y / 220 + (y % 3 ? 0 : 0.2));
    yield* row(5, 90, 190, (x, w, pick) => {
      const y = shore + 12 + pick(1) * 50;
      ball(x, y, 8, 4, "light");
      box(x + 6, y - 11, 2, 11, "light");
      box(x + 6, y - 12, 5, 3, "light");
    });
  },

  *charleston({ ball, box, cornice, pane, row, shop, tree, wall, width }, random, top, street) {
    yield* row(8, 48, 68, (x, w, pick, index, paint) => {
      const roof = street - 36 - 38 * Math.max(1, Math.round((street - top) / 38 - 1 - pick(2) * 2));
      wall(x, roof, w, street, paint);
      for (let y = roof + 10; y < street - 40; y += 38) {
        for (const at of [0.2, 0.5, 0.8]) pane(x + at * w - 5, y, 10, 21, pick(y + at * 10) < 0.15 ? "lit" : "glass");
      }
      cornice(x, roof, w, index % 2 ? "light" : paint);
      shop(x, street, w, ["sign", "teal", "far"][index % 3]);
    });
    for (let x = (width >> 1) % 280; x < width + 30; x += 280) {
      box(x - 8, top - 82, 17, 62, "light", (c, r) => (Math.abs(c - 8) <= r / 8));
      ball(x, top - 84, 2, 2, "lit");
      for (let half = 11; half < 24; half += 4) {
        const y = top + half * 8 - 108;
        wall(x - half, y, half * 2 + 1, street - y, "light");
        cornice(x - half, y + 5, half * 2 + 1, "light");
        for (const arch of [-half / 2, half / 2]) {
          ball(x + arch, y + 13, 3, 4, "glass");
          box(x + arch - 3, y + 13, 7, 11, "glass");
        }
      }
      ball(x, top + 114, 8, 8, "door");
      box(x, top + 108, 1, 7, "lit");
    }
    yield* row(9, 84, 130, (x, w, pick) => {
      tree(x, street + 4, 66 + pick(1) * 34, 27, true);
      box(x + 36, street - 46, 2, 50, "door");
      box(x + 34, street - 54, 6, 8, "lit");
    });
  },
};

function drawStreet({ ball, box, height, row, wall, width }, street) {
  box(0, street, width, height, "road");
  box(0, street, width, 8, "walk");
  return row(7, 66, 120, (x, w, pick, index, paint) => {
    const y = street + 2;
    for (const [top, name] of [[9, paint], [7, "glass"]]) box(x + 8, y - top, 40, top, name, (c, r) => c > top - r && c < 40 - top + r);
    wall(x, y, 56, 10, paint);
    for (const wheel of [11, 44]) ball(x + wheel, y + 10, 5, 5, "door");
  });
}

// Stops after each step, so the page can get a turn.
export function* paintCity({ canvas, city, seed, style }) {
  const { height, width } = canvas;
  const random = randomFrom(seed);
  const art = sketch(canvas, style, random);
  const street = height - CURB;

  art.box(0, 0, width, height, "sky-2");
  art.box(0, 0, width, height, "sky-1", (_, y) => 1 - y / height / 0.6);
  yield;
  art.box(0, 0, width, height * 0.7, "cloud", (x, y) => (smooth(random, x / 60, y / 13) * 0.7 + smooth(random, x / 15, y / 6) * 0.3 - 0.54) * 5);
  yield;
  yield* cities[city](art, random, Math.floor(height * 0.34), street);
  if (city !== "orlando") yield* drawStreet(art, street);
  canvas.getContext("2d").putImageData(art.image, 0, 0);
}

export function* paintFence({ canvas, seed, style }) {
  const { height, width } = canvas;
  const random = randomFrom(seed);
  const { box, image } = sketch(canvas, style, random);
  const wire = (x, y) => (x + MESH) % POSTS < 7 || (x + y) % MESH < 3 || (x - y + height * MESH) % MESH < 3;
  box(0, 0, width, height, "edge", wire);
  box(0, 0, width, height, "paint", (x, y) => wire(x, y) && wire(x + 1, y));
  yield;
  box(0, 0, width, height, "flecks", (x, y) => (wire(x, y) && smooth(random, x / 5, y / 5) > 0.88));
  canvas.getContext("2d").putImageData(image, 0, 0);
}
