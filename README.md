# Hi, I'm Shawn Rice

I'm a staff engineer with a frontend focus. I lead features from the first decision to production.

You can read about how I work at [iamshawnrice.com](https://iamshawnrice.com). This repo is that site. It's one page of plain HTML, CSS and JavaScript, with no framework and no build step.

## How it's built

Changes to how the site works start with a decision and a spec. AI agents help write both, and I approve each one before any code is written.

- [Decision records](docs/adrs) say what we're doing and why.
- [Specs](docs/specs) say what's changing, what success looks like and how it's tested.

## Run it

```sh
pnpm install
pnpm start
```

Then open http://localhost:3000. To test on a phone, connect it to the same network and open one of the other addresses that `pnpm start` prints.

## Edit it

- **Words, links and dates:** `public/index.html`
- **Colors, type and spacing:** the custom properties at the top of `public/css/site.css`
- **The worn texture:** the custom properties at the top of `public/css/texture.css`
- **The cities between sections:** `data-city` on each `.break` in `public/index.html` picks one, `public/css/texture.css` has its colors, and `public/js/city.js` draws it
- **Images:** `public/images`. Resize and compress them before you commit, because nothing does it for you.

Content changes only need a pull request. [ADR 0001](docs/adrs/0001-rebuild-portfolio-site.md) lists the changes that need a new decision record first.

## Check it

```sh
pnpm exec playwright install
pnpm check
```

The first line downloads the test browsers, and you only need it once. `pnpm check` validates the HTML, lints the CSS and JavaScript, and tests the page in Chromium, Firefox and WebKit. The same checks run on every pull request.

The tests check how the page is built and how it behaves, not what it says, so changing the words never means changing a test.

## Publish it

Merging to `develop` runs a [workflow](.github/workflows/publish.yml) that repeats the checks, then publishes the `public` folder to GitHub Pages. If a check fails, the live site stays as it was.

## Credits

The typeface is [Jost](https://indestructibletype.com/Jost.html), used under the [SIL Open Font License](public/fonts/jost-LICENSE.txt).
