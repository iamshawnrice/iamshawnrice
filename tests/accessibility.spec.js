import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["/", "/404.html"]) {
  for (const width of [390, 768, 1360]) {
    test(`has no accessibility problems on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);

      const { violations } = await new AxeBuilder({ page }).analyze();

      expect(violations.map(({ id, impact, nodes }) => `${impact}: ${id} at ${nodes[0].target}`)).toEqual([]);
    });
  }
}
