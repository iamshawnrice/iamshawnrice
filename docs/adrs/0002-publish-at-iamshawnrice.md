# ADR 0002: Publish the new site at iamshawnrice.com on GitHub Pages

- **Status:** Accepted (revision 2)
- **Date:** 2026-12-24
- **Decision owner:** Shawn Rice
- **Drafted with:** Claude
- **Amends:** [ADR 0001](0001-rebuild-portfolio-site.md)

## Context

ADR 0001 planned to replace the Next.js site at shawnricemakeswebsites.com, hosted on Vercel. Piece 1 of that plan is built and tested on a branch, but it hasn't been pushed or deployed.

The new site belongs at iamshawnrice.com instead. That address currently shows a short personal page: a photo, two paragraphs and two links. It is plain HTML and CSS in the `iamshawnrice` repo, and the domain already points to GitHub Pages.

The approved spec assumes Vercel in three places: a preview for every pull request, Vercel Analytics, and serving only the `public` folder. GitHub Pages needs a different answer for each.

## Decision

1. **Publish the new site at iamshawnrice.com, from the `iamshawnrice` repo.** It replaces the page that is there now.
2. **Host it on GitHub Pages.** The domain and its DNS records stay as they are.
3. **Publish with a GitHub Actions workflow that uploads the `public` folder.** It runs on each merge to `develop`, and only if the checks pass. It copies files and doesn't build anything, so there is still no build step.
4. **Preview changes locally before merging.** One command serves the site on my computer, and on a phone on the same network.
5. **Launch without analytics.** Vercel Analytics only works on Vercel. That leaves three uses of JavaScript: the texture, the reveals and the career deck.
6. **Leave shawnricemakeswebsites.com and its repo as they are.** None of this work is merged there.
7. **Move ADR 0001 and spec 0001 to the `iamshawnrice` repo, with this ADR,** so the decisions sit beside the code they describe.

## What this changes in ADR 0001

- **Context:** it describes the Next.js site, which isn't being replaced.
- **Decisions 2 and 3** (keep that repo and Vercel, remove its packages): replaced by this ADR.
- **Decision 5** (four uses of JavaScript): now three, because analytics is removed.

Everything else still applies, including that content changes don't need a new ADR. Adding analytics later does need one.

## Alternatives considered

| Option | Why not |
|---|---|
| Move the domain to Vercel | It would keep pull request previews and Vercel Analytics, but adds a DNS change and a second service for one static page. |
| Publish the whole `develop` branch, as now | It needs no workflow, but the tests, documents and setup files would also be served on the site. |
| Use a different analytics tool | It may be worth adding, but the launch doesn't depend on it, and it would send visitor data to another service. |
| Use the new site for both domains | shawnricemakeswebsites.com is staying as it is. |

## Consequences

**Better**

- Code, checks, hosting and history are all in one place.
- The domain keeps working through the change, with no DNS switch to wait for.
- A failed check stops a change from going live.
- There is no Next.js app to remove, so piece 1 gets smaller.

**Harder**

- There is no shareable link for reviewing a change before it goes live.
- There are no visitor counts.
- The Pages setting has to be switched from publishing a branch to publishing with GitHub Actions. That is done by hand, once, just before the first merge.
- The two sites describe the same career, so they can disagree. Each has to be kept up to date separately.
- The repo is named after my GitHub username, so its README could be shown on my GitHub profile. It should be written with that in mind.

**If it goes wrong:** switch the Pages setting back to publishing the branch, and revert the pull request. The current page comes back.

## Revision history

- **Revision 2 (2026-12-24):** Shawn chose GitHub Pages over Vercel. Previews are now local, publishing uses a workflow, and analytics is removed.
- **Revision 1 (2026-12-24):** First draft. Proposed moving the domain to Vercel.

## Approval

- [x] Approved by Shawn Rice on 2026-12-24.
