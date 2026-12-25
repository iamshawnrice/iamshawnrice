# ADR 0001: Rebuild the portfolio as a plain HTML page

- **Status:** Accepted (revision 3)
- **Date:** 2026-12-23, revised 2026-12-24
- **Decision owner:** Shawn Rice
- **Drafted with:** Claude
- **Amended by:** [ADR 0002](0002-publish-at-iamshawnrice.md), which changes where the site is published

## Context

The current site is a dark, card-based page built with Next.js. It lists jobs and skills but doesn't explain how I work. A new design, based on French enamel warning signs, is finished. It adds a statement of how I work, selected projects, a swipeable career deck, reveal animations and an aged, slightly glitchy texture.

It is one page, and its content is the same for every visitor. It has no server logic, no user data and no routes. The current setup is more than that needs:

- It ships React for content that never changes.
- The build ignores TypeScript errors, and image optimization is turned off.
- There are no automated tests.
- The README still describes the original template.

The new page says that automated tests run on my work. This repo should make that true.

## Decision

1. **Build the site with plain HTML, CSS and JavaScript.** There is no framework and no build step. The files in the repo are the files that get served.
2. **Keep the repo and Vercel hosting.** Vercel serves the page as static files.
3. **Remove everything the new site doesn't use.** That includes Next.js, React, Tailwind, shadcn/ui, Radix, the icon package, Geist, the old components, and unused images and placeholders.
4. **Put all content in the HTML.** With JavaScript off, every word is still readable, and the career deck becomes a plain list of jobs.
5. **Use JavaScript for four things only:** the texture, the reveal animations, the career deck and Vercel Analytics. The first three are small, separate files with no runtime dependencies. Reduced-motion settings turn the animations off. Analytics is the one the current site already uses, loaded as a script that Vercel serves.
6. **Draw the texture in code on a canvas.** It is decoration only. It loads after the content and is hidden from screen readers.
7. **Keep the design's colors, type and spacing in CSS custom properties.** Host the Jost font files in the repo.
8. **Run checks on every pull request:** HTML validation, linting, accessibility checks and browser tests. These tools are development dependencies and never reach visitors.

## What this ADR doesn't cover

**Content changes don't need a new ADR or an amendment to this one.** That includes:

- editing any copy, link, date or image
- adding, removing or reordering jobs, projects, skills or certifications
- adding, removing or renaming a section that uses existing styles

They need only a pull request that passes the checks. Two rules keep this practical:

- **Layouts adapt to their text.** No section or card has a height that only fits today's copy.
- **Tests check structure and behavior, not wording.** Rewriting a sentence never breaks a test.

**A new ADR is needed to** add a framework, a build step or a runtime dependency, add server-side code, collect visitor data in a new way, or change hosting.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep Next.js | It is my main framework, but that is a reason about me, not the site. This page uses almost none of what it offers. |
| Use Astro | It suits static sites, but one page doesn't need components or a build step. |
| Use an image for the texture | It would repeat visibly or need several large files, and couldn't adapt to each section's size. |
| Use an SVG noise filter | It is less code, but gives less control over the pixelated edges and glitch lines. |
| Use an animation library | It would make the deck easier to build, but adds a dependency for one component and a few reveals. |

## Consequences

**Better**

- Visitors download very little JavaScript, and the content appears before any effects.
- There are no runtime packages to update or patch.
- Copy can be edited directly in one HTML file.

**Harder**

- Repeated markup, such as the career cards, is copied by hand because there are no components.
- Images must be resized and compressed before they are committed.
- I own the deck's swipe, keyboard and focus behavior, so it needs real tests.
- The texture takes some work from the visitor's device. The spec needs a limit for it and a test on a slower phone.
- The site itself no longer demonstrates Next.js. The projects it describes have to do that.

## Revisit this decision if

- the site grows to several pages that share a layout
- content changes often enough that editing HTML by hand becomes a chore
- the texture can't meet its performance limit on a mid-range phone

## Revision history

- **Revision 3 (2026-12-24):** Writing the spec showed that revision 2 left no room for the analytics the site already had. Added it as a fourth use of JavaScript.
- **Revision 2 (2026-12-24):** Shawn sent the first draft back. Replaced Next.js with plain HTML, removed all unused packages, and put content changes outside the scope of this ADR.
- **Revision 1 (2026-12-23):** First draft. Proposed a static Next.js page.

## Approval

- [x] Revision 3 approved by Shawn Rice on 2026-12-24.
