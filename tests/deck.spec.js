// The deck's contents come from the HTML, so these tests read the jobs from the
// page instead of naming them.
import { expect, test } from "@playwright/test";

const deck = (page) => page.locator("[data-deck]");
const cards = (page) => deck(page).locator("> li");
const topCard = (page) => deck(page).locator('> li[data-depth="0"]');
const press = (page, name) => page.getByRole("button", { name, exact: true }).click();

async function open(page) {
  await page.goto("/");
  await expect(topCard(page)).toHaveCount(1);
  await deck(page).evaluate((element) => element.scrollIntoView({ block: "center" }));
  return cards(page).count();
}

async function expectOnTop(page, index) {
  const total = await cards(page).count();
  await expect(cards(page).nth(index)).toHaveAttribute("data-depth", "0");
  await expect(page.getByRole("status")).toContainText(`${index + 1} of ${total}`);
  await expect(page.locator(".deck-index [aria-current]")).toHaveCount(1);
  await expect(page.locator(".deck-index li").nth(index).locator("button")).toHaveAttribute("aria-current", "true");
}

async function drag(page, x, y = 0) {
  const box = await topCard(page).boundingBox();
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + x / 2, start.y + y / 2, { steps: 4 });
  await page.waitForTimeout(150); // slow enough not to count as a flick
  await page.mouse.move(start.x + x, start.y + y, { steps: 4 });
  await page.mouse.up();
}

// Changes the page's HTML before the browser sees it, as an edit to the file would.
async function withEditedJobs(page, edit) {
  await page.route("/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const start = html.indexOf("<li", html.indexOf("data-deck"));
    const end = html.indexOf("</li>", start) + 5;
    const job = html.slice(start, end);
    await route.fulfill({ response, body: html.slice(0, start) + edit(job) + html.slice(end) });
  });
}

test("starts on the first job", async ({ page }) => {
  await open(page);
  await expectOnTop(page, 0);
});

test("moves with Next and Previous, and wraps at both ends", async ({ page }) => {
  const total = await open(page);
  await press(page, "Previous");
  await expectOnTop(page, total - 1);
  await press(page, "Next");
  await expectOnTop(page, 0);
  await press(page, "Next");
  await expectOnTop(page, 1);
  await press(page, "Previous");
  await expectOnTop(page, 0);
});

test("keeps up with fast clicks", async ({ page }) => {
  const total = await open(page);
  await page.getByRole("button", { name: "Next", exact: true }).evaluate((next) => {
    for (let click = 0; click < 3; click += 1) next.click();
  });
  await expectOnTop(page, 3 % total);
});

test("moves on when swiped either way", async ({ page }) => {
  await open(page);
  await drag(page, -160);
  await expectOnTop(page, 1);
  await page.waitForTimeout(700);
  await drag(page, 160);
  await expectOnTop(page, 2);
});

test("springs back after a small drag", async ({ page }) => {
  await open(page);
  await drag(page, 40);
  await expectOnTop(page, 0);
  await expect(topCard(page)).toHaveCSS("translate", /^(none|0px( 0px)?)$/);
});

test("moves on when tapped", async ({ page }) => {
  await open(page);
  await topCard(page).click();
  await expectOnTop(page, 1);
});

test("jumps from the list of jobs", async ({ page }) => {
  const total = await open(page);
  await page.locator(".deck-index button").nth(total - 2).click();
  await expectOnTop(page, total - 2);
});

test("works with only a keyboard, and keeps focus where it was", async ({ page }) => {
  await open(page);
  const next = page.getByRole("button", { name: "Next", exact: true });
  await next.focus();
  await page.keyboard.press("Enter");
  await expectOnTop(page, 1);
  await page.keyboard.press("Space");
  await expectOnTop(page, 2);
  await expect(next).toBeFocused();
});

test("hides every card but the top one from screen readers", async ({ page }) => {
  const total = await open(page);
  await press(page, "Next");
  await expect(deck(page).locator("> li[inert]")).toHaveCount(total - 1);
  await expect(topCard(page)).not.toHaveAttribute("inert");
  const name = (await topCard(page).locator("h3").textContent()).trim();
  await expect(page.getByRole("status")).toContainText(name);
});

test("moves on when swiped with a finger", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can send real touches");
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  await open(page);
  const box = await topCard(page).boundingBox();
  const session = await context.newCDPSession(page);
  const touch = (type, points) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await touch("touchStart", [{ x, y }]);
  for (let moved = 20; moved <= 140; moved += 20) {
    await touch("touchMove", [{ x: x - moved, y }]);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd", []);

  await expectOnTop(page, 1);
  await context.close();
});

test("lets a touch scroll the page from on top of a card", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can send real touches");
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  await open(page);
  const box = await topCard(page).boundingBox();
  const before = await page.evaluate(() => window.scrollY);

  const session = await context.newCDPSession(page);
  const touch = (type, points) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await touch("touchStart", [{ x, y }]);
  for (let moved = 20; moved <= 200; moved += 20) {
    await touch("touchMove", [{ x, y: y - moved }]);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd", []);

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100);
  await expectOnTop(page, 0);
  await context.close();
});

test("changes cards instantly with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await press(page, "Next");
  await expectOnTop(page, 1);
  const moving = await deck(page).evaluate((element) => element.getAnimations({ subtree: true }).length);
  expect(moving).toBe(0);
  await expect(deck(page).locator(".leaving, .rising, .landed")).toHaveCount(0);
  await press(page, "Previous");
  await expectOnTop(page, 0);
});

test("shows every job when printed", async ({ page }) => {
  await open(page);
  // The cards slide into the stack at load, and Firefox finishes that even in print.
  await deck(page).evaluate((element) =>
    Promise.allSettled(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  );
  await page.emulateMedia({ media: "print" });
  const boxes = await cards(page).evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
  boxes.slice(1).forEach((box, i) => expect(box.top).toBeGreaterThanOrEqual(boxes[i].bottom - 1));
  await expect(page.locator(".deck-controls")).toBeHidden();
  await expect(page.locator(".deck-index")).toBeHidden();
});

test("stays a plain list if the script doesn't load", async ({ page }) => {
  await page.route("**/deck.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".has-deck")).toHaveCount(0);
  for (const card of await cards(page).all()) await expect(card).toBeVisible();
});

test("picks up a new job from the HTML", async ({ page }) => {
  await page.goto("/");
  const total = await cards(page).count();
  await withEditedJobs(page, (job) => job + job);
  await open(page);
  await expect(cards(page)).toHaveCount(total + 1);
  await expect(page.locator(".deck-index li")).toHaveCount(total + 1);
  await expectOnTop(page, 0);
});

for (const width of [320, 1360]) {
  test(`grows to fit three times the text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await withEditedJobs(page, (job) => job.replace(/<p>(.*?)<\/p>/s, "<p>$1 $1 $1</p>"));
    await open(page);

    const heights = await cards(page).evaluateAll((items) =>
      items.map((item) => ({ box: item.offsetHeight, overflow: item.scrollHeight - item.clientHeight })),
    );
    expect(new Set(heights.map(({ box }) => box)).size).toBe(1);
    heights.forEach(({ overflow }) => expect(overflow).toBeLessThanOrEqual(0));
    const controls = await page.locator(".deck-controls").boundingBox();
    const card = await topCard(page).boundingBox();
    expect(controls.y).toBeGreaterThan(card.y + card.height);
  });
}
