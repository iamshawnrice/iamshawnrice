// The entries come from the HTML, so these tests count them instead of naming them.
import { expect, test } from "@playwright/test";

const entries = (page) => page.locator("[data-reveal] > *");
const unseen = (page) => page.locator(".unseen");
const moving = (page) => page.locator(".unseen, .revealing");

// Counts how many times each entry animates, by its rule, which draws once each time.
async function open(page, path = "/") {
  await page.addInitScript(() => {
    window.draws = [];
    document.addEventListener("animationstart", ({ animationName, target }) => {
      if (animationName === "draw") window.draws.push([...target.parentElement.children].indexOf(target));
    });
  });
  await page.goto(path);
}

const draws = (page) => page.evaluate(() => window.draws.toSorted());
const everyEntry = async (page) => [...Array(await entries(page).count()).keys()];
const middle = (entry) => entry.evaluate((element) => element.scrollIntoView({ block: "center" }));

async function expectAllVisible(page) {
  const hidden = await entries(page).evaluateAll((items) =>
    items
      .flatMap((item) => [item, ...item.querySelectorAll("*")])
      .filter((element) => {
        const { clipPath, opacity } = getComputedStyle(element);
        return opacity !== "1" || clipPath !== "none";
      })
      .map((element) => element.outerHTML.slice(0, 80)),
  );
  expect(hidden).toEqual([]);
  for (const entry of await entries(page).all()) {
    await expect(entry).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  }
}

test("animates each entry once, the first time it scrolls into view", async ({ page }) => {
  await open(page);
  const all = await everyEntry(page);
  await expect(unseen(page)).toHaveCount(all.length);
  expect(await draws(page)).toEqual([]);

  for (const entry of await entries(page).all()) {
    await middle(entry);
    await expect(entry).not.toHaveClass(/unseen|revealing/);
  }
  await expect.poll(() => draws(page)).toEqual(all);
  await expectAllVisible(page);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  for (const entry of await entries(page).all()) await middle(entry);
  await page.waitForTimeout(200);
  expect(await draws(page)).toEqual(all);
});

test("doesn't animate entries already on screen at load", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 6000 });
  // The hero fills any screen, which would push the entries off this one.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      document.head.append(Object.assign(document.createElement("style"), { textContent: ".hero { min-height: 0 !important; }" }));
    });
  });
  await open(page);
  await page.waitForTimeout(300);
  expect(await draws(page)).toEqual([]);
  await expect(moving(page)).toHaveCount(0);
  await expectAllVisible(page);
});

test("doesn't animate the entries a link opens on", async ({ page }) => {
  await open(page, "/#work");
  await page.waitForTimeout(300);
  await expect(entries(page).first()).toBeInViewport();
  await expect(entries(page).first()).not.toHaveClass(/unseen|revealing/);
  expect(await draws(page)).toEqual([]);
});

test("moves nothing to make room", async ({ page }) => {
  await open(page);
  // offsetTop and offsetHeight ignore transforms, so these change only if the layout does.
  const layout = () =>
    page.evaluate(() => [
      document.documentElement.scrollHeight,
      ...[...document.querySelectorAll("[data-reveal] > *, #people")].map((element) => element.offsetTop),
      ...[...document.querySelectorAll("[data-reveal] *, #people")].map((element) => element.offsetHeight),
    ]);
  await page.evaluate(() => document.fonts.ready);
  await expect(unseen(page)).not.toHaveCount(0);
  const before = await layout();

  await middle(entries(page).first());
  await expect(page.locator(".revealing")).not.toHaveCount(0);
  expect(await layout()).toEqual(before);
  await expect(page.locator(".revealing")).toHaveCount(0);
  expect(await layout()).toEqual(before);
});

test("shows a hidden entry at once when a link in it gets focus", async ({ page }) => {
  await open(page);
  const entry = entries(page).filter({ has: page.locator("a") }).first();
  await expect(entry).toHaveClass(/unseen/);
  const index = await entry.evaluate((element) => [...element.parentElement.children].indexOf(element));

  const classes = await entry.evaluate((element) => {
    element.querySelector("a").focus();
    return element.className;
  });

  expect(classes).not.toMatch(/unseen|revealing/);
  await page.waitForTimeout(300);
  expect(await draws(page)).not.toContain(index);
});

test("animates on the way back up after jumping to the end", async ({ page }) => {
  await open(page, "/#contact");
  const all = await everyEntry(page);
  await expect(unseen(page)).toHaveCount(all.length);
  await expect(page.locator("#contact")).toBeInViewport();

  for (const index of all.toReversed()) {
    await middle(entries(page).nth(index));
    await expect(entries(page).nth(index)).not.toHaveClass(/unseen|revealing/);
  }
  await expect.poll(() => draws(page)).toEqual(all);
  await expectAllVisible(page);
});

test("shows everything from the start with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expectAllVisible(page);
  await middle(entries(page).first());
  await expect(entries(page).first()).not.toHaveClass(/unseen|revealing/);
  expect(await draws(page)).toEqual([]);
});

test("shows everything in print, and doesn't animate again afterwards", async ({ page }) => {
  await open(page);
  await middle(entries(page).first());
  await expect(entries(page).first()).not.toHaveClass(/unseen|revealing/);
  const before = await draws(page);

  await page.emulateMedia({ media: "print" });
  await expectAllVisible(page);
  await page.emulateMedia({ media: "screen" });
  await page.waitForTimeout(200);

  expect((await draws(page)).filter((index) => index === 0)).toEqual(before.filter((index) => index === 0));
});

test("shows everything if the script doesn't load", async ({ page }) => {
  await page.route("**/reveal.js", (route) => route.abort());
  await open(page);
  await expectAllVisible(page);
});
