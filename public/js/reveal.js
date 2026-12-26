// Animates each entry the first time it scrolls into view. The animations are in
// site.css, which leaves them out for print and reduced motion. Without this
// script, every entry is visible from the start.

const observer = new IntersectionObserver(
  (sightings) => {
    for (const { isIntersecting, target } of sightings) if (isIntersecting) reveal(target);
  },
  // Wait until an entry is a little way up the screen, so its start isn't missed.
  { rootMargin: "0px 0px -10%" },
);

async function reveal(entry) {
  observer.unobserve(entry);
  entry.classList.replace("unseen", "revealing");
  // Clear the class once it's done, or going back from print would replay it.
  await Promise.allSettled(entry.getAnimations({ subtree: true }).map(({ finished }) => finished));
  entry.classList.remove("revealing");
}

function showNow(entry) {
  observer.unobserve(entry);
  entry.classList.remove("unseen", "revealing");
}

function start() {
  for (const entry of document.querySelectorAll("[data-reveal] > *")) {
    const { top, bottom } = entry.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) continue;
    entry.classList.add("unseen");
    entry.addEventListener("focusin", () => showNow(entry));
    observer.observe(entry);
  }
}

// The browser may only jump to a #link in the address just after the load event,
// so wait one more frame to know which entries are already on screen.
const startNextFrame = () => requestAnimationFrame(start);
if (document.readyState === "complete") startNextFrame();
else addEventListener("load", startNextFrame, { once: true });
