// These tests check structure and behavior, never wording, so that rewriting
// a sentence or adding a job doesn't break them. See ADR 0001.
import { readdir, readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1024, 1360, 1920];

test("loads without errors or missing files", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("requestfailed", (request) => problems.push(`failed: ${request.url()}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });

  await page.goto("/", { waitUntil: "networkidle" });

  expect(problems).toEqual([]);
});

for (const width of widths) {
  for (const textSize of ["100%", "200%"]) {
    test(`fits a ${width}px screen with text at ${textSize}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.addStyleTag({ content: `html { font-size: ${textSize}; }` });
      await page.evaluate(() => document.fonts.ready);

      const cutOff = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth + 1;
        return [...document.querySelectorAll("h1, h2, h3, p, a, dt, dd, img")]
          .filter((element) => {
            const { left, right } = element.getBoundingClientRect();
            return left < -1 || right > limit;
          })
          .map((element) => element.outerHTML.slice(0, 80));
      });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(cutOff).toEqual([]);
      expect(sideways).toBeLessThanOrEqual(0);
    });
  }
}

for (const [width, height] of [[375, 667], [390, 844], [768, 1024], [1280, 720], [1920, 1080]]) {
  test(`fills a ${width}x${height} screen with the header and hero`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const end = await page.locator(".hero").evaluate((hero) => hero.getBoundingClientRect().bottom);
    expect(Math.abs(end - height)).toBeLessThanOrEqual(1);
  });
}

test("shows all of its text with JavaScript off", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const main = page.locator("main");
  const words = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);

  const visible = words(await main.innerText());

  expect(visible.length).toBeGreaterThan(0);
  expect(visible).toEqual(words(await main.textContent()));
  await context.close();
});

test("reaches every link and button with the keyboard", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari skips links on Tab unless the visitor turns it on");
  await page.goto("/");
  const total = await page.locator("a[href], button").count();

  const reached = new Set();
  for (let step = 0; step < total; step += 1) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      const box = element.getBoundingClientRect();
      return {
        index: [...document.querySelectorAll("a[href], button")].indexOf(element),
        outlined: getComputedStyle(element).outlineStyle !== "none",
        onScreen: box.bottom > 0 && box.top < window.innerHeight,
      };
    });
    expect(focused).toMatchObject({ outlined: true, onScreen: true });
    reached.add(focused.index);
  }

  expect(reached.size).toBe(total);
  expect(reached.has(-1)).toBe(false);
});

test("downloads less than 200 KB on a first visit", async ({ page }) => {
  let bytes = 0;
  page.on("response", async (response) => {
    bytes += Number((await response.allHeaders())["content-length"] ?? 0);
  });

  await page.goto("/", { waitUntil: "networkidle" });

  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(200 * 1024);
});

test("keeps all of its JavaScript under 10 KB compressed", async () => {
  const folder = new URL("../public/js/", import.meta.url);
  const files = await Promise.all((await readdir(folder)).map((name) => readFile(new URL(name, folder))));
  const bytes = files.reduce((total, file) => total + gzipSync(file, { level: 9 }).length, 0);

  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(10_000);
});
