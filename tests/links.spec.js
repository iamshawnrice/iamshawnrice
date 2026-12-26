// Checks links and files on this site. Links to other sites aren't checked,
// because their downtime shouldn't stop a change here.
import { expect, test } from "@playwright/test";

const live = "https://iamshawnrice.com";

for (const path of ["/", "/404.html"]) {
  test(`has no broken internal links on ${path}`, async ({ page, request, baseURL }) => {
    await page.goto(path);
    const addresses = await page.evaluate(() => {
      const list = [...document.querySelectorAll("[href], [src]")].map((element) => element.href || element.src);
      const social = document.querySelector('meta[property="og:image"]');
      const sources = [...document.querySelectorAll("[srcset]")].flatMap((element) =>
        element.srcset.split(",").map((entry) => new URL(entry.trim().split(/\s+/)[0], location.href).href),
      );
      return [...list, ...sources, ...(social ? [social.content] : [])];
    });

    const internal = [...new Set(addresses.map((address) => address.replace(live, baseURL)))].filter((address) =>
      address.startsWith(baseURL),
    );
    expect(internal.length).toBeGreaterThan(0);

    const broken = [];
    for (const address of internal) {
      const { hash, pathname } = new URL(address);
      const response = await request.get(pathname);
      if (!response.ok()) {
        broken.push(`${pathname} returned ${response.status()}`);
      } else if (hash && !(await response.text()).includes(`id="${hash.slice(1)}"`)) {
        broken.push(`${pathname} has nothing with the id ${hash}`);
      }
    }
    expect(broken).toEqual([]);
  });
}
