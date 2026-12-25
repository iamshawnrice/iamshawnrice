# Spec 0001: Rebuild the portfolio site

- **Status:** Approved (revision 2)
- **Date:** 2026-12-24
- **Decision records:** [ADR 0001](../adrs/0001-rebuild-portfolio-site.md) and [ADR 0002](../adrs/0002-publish-at-iamshawnrice.md)
- **Owner:** Shawn Rice
- **Drafted with:** Claude

## Summary

Replace the current page at iamshawnrice.com with one static page in the enamel-sign design, published with GitHub Pages. The work ships in five pull requests. Each one leaves the live site complete and usable, and can be reverted on its own.

| # | Piece | What visitors get |
|---|---|---|
| 1 | Static page and publishing | The full new design and all its content, without effects |
| 2 | Automated checks | No visible change |
| 3 | Career deck | Jobs become a stack of swipeable cards |
| 4 | Reveals | Selected Work entries animate in on scroll |
| 5 | Texture | The aged, glitchy enamel surface |

Pieces 1 and 2 go first, in that order. Pieces 3, 4 and 5 can then ship in any order.

**Not included:** a resume or a link to one, the LFGForge video, analytics, extra pages, a dark theme, and any change to shawnricemakeswebsites.com.

## File layout

```
public/            everything visitors can request
  index.html
  404.html
  css/site.css
  js/deck.js  js/reveal.js  js/texture.js
  fonts/  images/
tests/
docs/adrs/  docs/specs/
.github/workflows/
package.json       development tools only
```

## Piece 1: Static page and publishing

**What changes**

- Add `index.html` and `site.css` with every section of the approved design: header, hero, Rules of Work, quote, Selected Work, Works Well with Others, Career, Expertise and Certifications, and the footer.
- Use one page for all screen sizes. The three bolts on each side of the portrait keep their direction at every width.
- Show Career as a plain list of jobs with dates, titles and descriptions. Piece 3 builds on this list.
- Link each certification to its public credential.
- Link to email, LinkedIn and GitHub in the footer. There is no resume link.
- Write a page title, description and social preview that use the address `https://iamshawnrice.com/`.
- Add a workflow that runs on each merge to `develop`. It validates the HTML, then uploads the `public` folder to GitHub Pages. If validation fails, nothing is published.
- Delete the old page: `index.html`, `style.css`, `assets/` and `CNAME`. The domain is kept in the repo's Pages settings, so the `CNAME` file is no longer used.
- Add a README on how to run, test and edit the site. It could appear on my GitHub profile, so it opens with who I am.

**Done by hand, just before merging**

- In the repo's Pages settings, change the source from the branch to GitHub Actions, and confirm that the custom domain is still set.

**Success looks like**

- All approved copy is on the page and readable with JavaScript off.
- Nothing overflows or scrolls sideways from 320 to 1920 pixels wide, or with text enlarged to 200%.
- The first visit downloads less than 200 KB, including fonts and the portrait.
- `package.json` has no runtime dependencies.

**Test plan**

- Compare the page with the design at 390 and 1360 pixels.
- Check 768 pixels, which the design doesn't cover. Mentoring, Hiring and Presenting must sit in one column or three, never two and one.
- Try every link, then go through the page with only a keyboard.
- Before merging: open the page in Safari and Firefox, and on a real phone over the local network.
- After merging: confirm that iamshawnrice.com and www.iamshawnrice.com show the new page over HTTPS, and that `/package.json`, `/docs/` and `/style.css` return the 404 page.

## Piece 2: Automated checks

**What changes**

- Add a GitHub Actions workflow that runs on every pull request: HTML validation, CSS and JavaScript linting, a broken-link check, accessibility checks, and Playwright tests in Chromium, Firefox and WebKit.
- Make publishing wait for the same checks, not just HTML validation.
- Add one command that runs the same checks locally.

**Success looks like**

- A pull request with invalid HTML, a dead internal link or a serious accessibility problem fails.
- A pull request that only rewrites copy passes, with no test changes.
- Nothing is published from a commit that fails a check.
- The whole run takes under five minutes.

**Test plan**

- Open a throwaway pull request that breaks one thing at a time, and confirm that each check fails for the right reason.
- Open another that changes a paragraph and adds a job, and confirm that it passes.

## Piece 3: Career deck

**What changes**

- `deck.js` turns the job list into a stack of cards. If it doesn't load, the list stays.
- Swipe or drag in either direction, tap the top card, or press Next to move forward. Previous goes back. The deck wraps at both ends.
- The list of jobs beside the deck jumps to any card and marks the current one.
- A new card lands with a brief glitch.
- The stack is as tall as its longest card, so longer text never overflows.

**Success looks like**

- Adding or removing a job in the HTML updates the deck, the list and the "1 of 6" count, with no JavaScript change.
- A small drag springs back, and scrolling up or down over a card still scrolls the page.
- Everything works with only a keyboard. Screen readers announce the new position and never read hidden cards.
- With reduced motion on, cards change instantly.
- Printing shows every job.

**Test plan**

- Automate: swipe both ways, short drag, tap, Next, Previous, wrapping, jumping from the list, keyboard use, reduced motion, JavaScript off, and a card with three times the usual text.
- By hand: swipe on a real iPhone and a real Android phone.

## Piece 4: Reveals

**What changes**

- `reveal.js` animates each Selected Work entry the first time it scrolls into view: the rule draws, the heading wipes in, the text drops, and the red line snaps into place.

**Success looks like**

- Each entry animates once, and entries already on screen at load don't animate.
- Nothing on the page moves to make room.
- Tabbing to a link inside a hidden entry shows the entry immediately.
- With reduced motion on, in print or without JavaScript, everything is visible from the start.

**Test plan**

- Automate each point above, plus jumping straight to `#contact` and scrolling back up.
- By hand: scroll quickly from top to bottom, and confirm that no entry stays hidden.

## Piece 5: Texture

**What changes**

- `texture.js` draws the worn enamel, streaks and glitch lines on canvases behind each section, the cards and the Email button.
- Each area is drawn shortly before it scrolls into view, not all at once at load.
- The pattern is the same on every visit, so the page never looks different by accident.

**Success looks like**

- On a simulated mid-range phone, drawing never blocks the page for more than 50 milliseconds at a time.
- The main heading appears no later than it did before this piece.
- Text keeps at least the contrast it needs to be readable over the darkest marks.
- Screen readers ignore it, and clicks pass through it.
- If it fails or is slow, visitors see the plain page from piece 1.

**Test plan**

- Record performance before and after with the processor slowed four times, and attach both results to the pull request.
- Automate: resizing the window, rotating a phone, and text contrast.
- By hand: look for seams, blur and heavy patches on a phone and a laptop.
- If it can't meet the time limit, stop and return to ADR 0001.

## Limits for the whole site

- All JavaScript in this repo is under 10 KB compressed.
- Lighthouse scores at least 95 in every category on mobile.
- It works in the current and previous versions of Chrome, Edge, Firefox and Safari.

These are targets, not measurements. Piece 1 gives the first real numbers.

## Release and rollback

Each piece gets its own branch and pull request. Shawn runs the branch locally with `pnpm start` and tests it before merging. Merging publishes it, and Shawn then checks the live site.

To undo a piece, revert its pull request, and the workflow publishes the previous version. To undo piece 1, also change the Pages source back to the branch.

## Revision history

- **Revision 2 (2026-12-24):** Moved the site to iamshawnrice.com and GitHub Pages, following ADR 0002. Added the publishing workflow to piece 1, replaced hosted previews with local testing, and removed analytics and the resume link.
- **Revision 1 (2026-12-24):** Approved, then replaced before anything was published. Planned for shawnricemakeswebsites.com on Vercel.

## Approval

- [x] Revision 2 approved by Shawn Rice on 2026-12-24.
