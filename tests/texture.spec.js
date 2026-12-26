// The texture is decoration, so these tests check that it's drawn, that it keeps
// up with the page, and that it never gets in the way of the words.
import { expect, test } from "@playwright/test";

const textures = (page) => page.locator("canvas.texture");

// How many canvases near the screen don't match the size of the area they cover.
const unfinished = (page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll("canvas.texture")].filter((canvas) => {
        const { bottom, top } = canvas.getBoundingClientRect();
        if (bottom < 0 || top > innerHeight) return false;
        const cell = Number(getComputedStyle(canvas).getPropertyValue("--cell"));
        return canvas.width !== Math.ceil(canvas.clientWidth / cell) || canvas.height !== Math.ceil(canvas.clientHeight / cell);
      }).length,
  );

async function open(page) {
  await page.goto("/");
  await expect(textures(page)).not.toHaveCount(0);
}

async function drawAll(page) {
  for (const area of await page.locator(".section").all()) {
    await area.evaluate((element) => element.scrollIntoView());
    await expect.poll(() => unfinished(page)).toBe(0);
  }
}

const pictures = (page) => textures(page).evaluateAll((all) => all.map((canvas) => canvas.toDataURL()));

test("covers every section, card and the main button, unseen by screen readers", async ({ page }) => {
  await open(page);
  const areas = page.locator(".section, .has-deck .row, .button");
  await expect(textures(page)).toHaveCount(await areas.count());
  await expect(page.locator('canvas.texture:not([aria-hidden="true"])')).toHaveCount(0);
  for (const texture of await textures(page).all()) await expect(texture).toHaveCSS("pointer-events", "none");
});

test("draws an area only when it's about to scroll into view", async ({ page }) => {
  await open(page);
  await expect.poll(() => unfinished(page)).toBe(0);
  const last = page.locator(".section > .texture").last();
  await page.waitForTimeout(300);
  expect(await last.evaluate((canvas) => canvas.width)).toBe(0);

  await last.evaluate((canvas) => canvas.scrollIntoView());
  await expect.poll(() => last.evaluate((canvas) => canvas.width)).toBeGreaterThan(0);
});

test("looks the same on every visit", async ({ page }) => {
  await open(page);
  await drawAll(page);
  const first = await pictures(page);
  await page.reload();
  await expect(textures(page)).not.toHaveCount(0);
  await drawAll(page);

  expect((await pictures(page)).map((picture, index) => picture === first[index])).toEqual(first.map(() => true));
  expect(new Set(first).size).toBe(first.length);
});

for (const [change, before, after] of [
  ["the window is resized", { width: 1360, height: 900 }, { width: 900, height: 700 }],
  ["a phone is rotated", { width: 390, height: 844 }, { width: 844, height: 390 }],
]) {
  test(`redraws to fit when ${change}`, async ({ page }) => {
    await page.setViewportSize(before);
    await open(page);
    await drawAll(page);

    await page.setViewportSize(after);

    await drawAll(page);
    const { above, sideways } = await page.evaluate(() => ({
      above: document.querySelector("canvas.texture").getBoundingClientRect().top + scrollY,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(above).toBeCloseTo(0, 0);
    expect(sideways).toBeLessThanOrEqual(0);
  });
}

for (const width of [320, 390, 768, 1360, 1920]) {
  test(`keeps text readable over its darkest marks at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    // Straighten the stack, so each card's text lines up with its own texture.
    await page.addStyleTag({ content: ".row { translate: none !important; rotate: none !important; }" });
    await drawAll(page);

    const { checked, faint } = await page.evaluate(() => {
      const light = ([r, g, b]) => {
        const [R, G, B] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * R + 0.7152 * G + 0.0722 * B;
      };
      const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const parse = (color) => color.match(/[\d.]+/g).map(Number);
      const canvases = [...document.querySelectorAll("canvas.texture")];
      const pixels = new Map(
        canvases.map((canvas) => [canvas, canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data]),
      );
      const seen = [];
      const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (words.nextNode()) {
        const parent = words.currentNode.parentElement;
        const area = parent.closest(".button, .has-deck .row, .section");
        const canvas = area?.querySelector(":scope > .texture") ?? (parent.closest(".site-header") && canvases[0]);
        if (!words.currentNode.data.trim() || !canvas) continue;

        const { color, fontSize, fontWeight } = getComputedStyle(parent);
        const size = parseFloat(fontSize);
        const needed = size >= 24 || (size >= 18.66 && fontWeight >= 700) ? 3 : 4.5;
        const plain = parse(getComputedStyle(area ?? document.body).backgroundColor);
        const base = plain[3] === 0 ? parse(getComputedStyle(document.body).backgroundColor) : plain;
        const box = canvas.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(words.currentNode);

        let lowest = Infinity;
        for (const rect of range.getClientRects()) {
          const column = (x) => Math.floor(((x - box.left) / box.width) * canvas.width);
          const line = (y) => Math.floor(((y - box.top) / box.height) * canvas.height);
          for (let y = Math.max(0, line(rect.top)); y <= Math.min(canvas.height - 1, line(rect.bottom)); y += 1) {
            for (let x = Math.max(0, column(rect.left)); x <= Math.min(canvas.width - 1, column(rect.right)); x += 1) {
              const at = (y * canvas.width + x) * 4;
              const data = pixels.get(canvas);
              const behind = data[at + 3] ? [data[at], data[at + 1], data[at + 2]] : base;
              lowest = Math.min(lowest, contrast(light(parse(color)), light(behind)));
            }
          }
        }
        seen.push({ text: words.currentNode.data.trim().slice(0, 40), lowest: Number(lowest.toFixed(2)), needed });
      }
      return { checked: seen.length, faint: seen.filter(({ lowest, needed }) => lowest < needed) };
    });

    expect(checked).toBeGreaterThan(0);
    expect(faint).toEqual([]);
  });
}

for (const file of ["texture.js", "texture.css"]) {
  test(`leaves the plain page if ${file} doesn't load`, async ({ page }) => {
    await page.route(`**/${file}`, (route) => route.abort());
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(textures(page)).toHaveCount(0);
    await expect(page.locator("h1")).toBeVisible();
  });
}

test("stays out of print", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  for (const texture of await textures(page).all()) await expect(texture).toBeHidden();
});
