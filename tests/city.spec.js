// The cities between sections are decoration, so these tests check that each one is
// drawn, stays still while the page scrolls over it, and never gets in the way.
import { expect, test } from "@playwright/test";

const breaks = (page) => page.locator(".break");
const cities = (page) => page.locator(".break > canvas.city");
const fences = (page) => page.locator(".break > canvas.fence");

async function open(page) {
  await page.goto("/");
  await expect(cities(page)).toHaveCount(await breaks(page).count());
  await expect(fences(page)).toHaveCount(await breaks(page).count());
}

// Scrolls to a break and waits until its city and fence are drawn to fit.
async function show(page, index) {
  await breaks(page).nth(index).evaluate((element) => element.scrollIntoView({ block: "center" }));
  for (const layer of [cities(page).nth(index), fences(page).nth(index)]) {
    await expect
      .poll(() =>
        layer.evaluate((canvas) => {
          const cell = Number(getComputedStyle(canvas).getPropertyValue("--cell"));
          return canvas.width === Math.ceil(canvas.clientWidth / cell) && canvas.height === Math.ceil(canvas.clientHeight / cell);
        }),
      )
      .toBe(true);
  }
  return cities(page).nth(index).evaluate((canvas) => canvas.toDataURL());
}

async function showAll(page) {
  const pictures = [];
  for (let index = 0; index < (await breaks(page).count()); index += 1) pictures.push(await show(page, index));
  return pictures;
}

test("draws a different city in each break, the same on every visit", async ({ page }) => {
  await open(page);
  const first = await showAll(page);
  expect(first.length).toBeGreaterThan(0);
  expect(new Set(first).size).toBe(first.length);

  await open(page);
  const second = await showAll(page);
  expect(second.map((picture, index) => picture === first[index])).toEqual(first.map(() => true));
});

test("has a color for everything it draws", async ({ page }) => {
  await open(page);
  await showAll(page);
  const gaps = await cities(page).evaluateAll((all) =>
    all.map((canvas) => {
      const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      return data.filter((value, index) => index % 4 === 3 && value < 255).length;
    }),
  );
  expect(gaps).toEqual(gaps.map(() => 0));
});

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1920, height: 1080 }]) {
  test(`redraws to fill a ${size.width}x${size.height} screen`, async ({ page }) => {
    await open(page);
    await show(page, 0);
    await page.setViewportSize(size);
    await showAll(page);
  });
}

for (const size of [{ width: 390, height: 844 }, { width: 1360, height: 900 }]) {
  test(`keeps rust to 5% of the fence at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page);
    await showAll(page);
    const shares = await fences(page).evaluateAll((all) =>
      all.map((canvas) => {
        const style = getComputedStyle(canvas);
        const [rust, ...paint] = ["flecks", "paint", "edge"].map((name) => parseInt(style.getPropertyValue(`--${name}`).trim().slice(1), 16));
        const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
        let [rusty, painted] = [0, 0];
        for (let at = 0; at < data.length; at += 4) {
          const color = (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
          if (color === rust) rusty += 1;
          if (paint.includes(color)) painted += 1;
        }
        return rusty / (rusty + painted);
      }),
    );
    for (const share of shares) {
      expect(share).toBeGreaterThan(0);
      expect(share).toBeLessThanOrEqual(0.05);
    }
  });
}

test("moves the city far less than its window and fence", async ({ page }) => {
  await open(page);
  await show(page, 0);
  const tops = () =>
    page.evaluate(async () => {
      // The drift catches up with the scroll when the next frame is drawn.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [".break", ".fence", ".city"].map((name) => document.querySelector(name).getBoundingClientRect().top);
    });
  const [windowBefore, fenceBefore, cityBefore] = await tops();
  await page.evaluate(() => window.scrollBy(0, 100));
  const [windowAfter, fenceAfter, cityAfter] = await tops();

  expect(windowAfter).toBeCloseTo(windowBefore - 100, 0);
  expect(fenceBefore).toBeLessThan(windowBefore);
  expect(fenceAfter - windowAfter).toBeCloseTo(fenceBefore - windowBefore, 0);
  const drifts = await page.evaluate(() => CSS.supports("animation-timeline: view()"));
  const drift = cityBefore - cityAfter;
  if (drifts) expect(drift).toBeGreaterThan(5);
  else expect(drift).toBe(0);
  expect(drift).toBeLessThan(25);
});

test("fills its window with the city all the way up the screen", async ({ page }) => {
  await open(page);
  await show(page, 0);
  const gaps = await page.evaluate(async () => {
    const [area, city] = [".break", ".city"].map((name) => document.querySelector(name));
    const start = area.getBoundingClientRect().top + scrollY - innerHeight;
    const found = [];
    for (let step = 0; step <= 20; step += 1) {
      scrollTo(0, start + (step / 20) * (innerHeight + area.offsetHeight));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const [hole, picture] = [area, city].map((element) => element.getBoundingClientRect());
      const top = Math.max(0, hole.top);
      const bottom = Math.min(innerHeight, hole.bottom);
      if (top < bottom && (picture.top > top + 1 || picture.bottom < bottom - 1)) found.push(step);
    }
    return found;
  });
  expect(gaps).toEqual([]);
});

test("blurs the city more than the fence, without widening the page", async ({ page }) => {
  await open(page);
  const blur = (layer) => layer.evaluate((canvas) => parseFloat(getComputedStyle(canvas).filter.replace("blur(", "")));
  const fence = await blur(fences(page).first());
  expect(fence).toBeGreaterThan(0);
  expect(await blur(cities(page).first())).toBeGreaterThan(fence);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("scrolls the city with the page with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await show(page, 0);
  await expect(cities(page).first()).toHaveCSS("position", "absolute");
});

test("is hidden from screen readers and lets clicks through", async ({ page }) => {
  await open(page);
  await expect(page.locator('.break:not([aria-hidden="true"])')).toHaveCount(0);
  for (const layer of await breaks(page).locator("canvas").all()) await expect(layer).toHaveCSS("pointer-events", "none");
});

test("moves nothing when it loads", async ({ page }) => {
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  await page.route("**/texture.js", (route) => route.abort());
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const plain = await height();

  await page.unroute("**/texture.js");
  await open(page);
  await page.evaluate(() => document.fonts.ready);
  await showAll(page);
  expect(await height()).toBe(plain);
});

test("goes back to a plain rule in print", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  for (const layer of await breaks(page).locator("canvas").all()) await expect(layer).toBeHidden();
  await expect(breaks(page).first()).toHaveCSS("border-top-width", "6px");
});
