// Turns the list of jobs into a stack of cards. Everything it shows comes from
// the HTML, so adding or removing a job needs no change here. Without this
// script, the plain list stays.

const FLY_OUT = 300;
const RISE = 240;
const SWIPE_DISTANCE = 90;
const FLICK_DISTANCE = 24;
const FLICK_SPEED = 0.5; // pixels per millisecond
const TAP_DISTANCE = 5;

const stillness = matchMedia("(prefers-reduced-motion: reduce)");

function element(tag, properties = {}, children = []) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function button(label, onclick) {
  return element("button", { type: "button", className: "deck-button", textContent: label, onclick });
}

function buildDeck(list) {
  const cards = [...list.children];
  if (cards.length < 2) return;

  let current = 0;
  let finish = null;
  let timer = 0;
  let drag = null;

  const nameOf = (card) => card.querySelector("h3").textContent;
  const at = (index) => (index + cards.length) % cards.length;

  const jumps = cards.map((card, index) =>
    element("button", { type: "button", onclick: () => go(index) }, [
      element("span", { textContent: card.querySelector(".dates").textContent }),
      element("strong", { textContent: nameOf(card) }),
    ]),
  );
  const index = element(
    "ul",
    { className: "deck-index", role: "list", ariaLabel: "Jump to a job" },
    jumps.map((jump) => element("li", {}, [jump])),
  );

  const name = element("span", { className: "visually-hidden" });
  const position = element("span");
  const status = element("p", { className: "deck-status", role: "status" }, [name, position]);
  const controls = element("div", { className: "deck-controls" }, [
    button("Previous", back),
    button("Next", () => go(at(current + 1))),
    status,
  ]);

  function show() {
    cards.forEach((card, i) => {
      const depth = at(i - current);
      card.dataset.depth = Math.min(depth, 3);
      card.style.zIndex = cards.length - depth;
      card.inert = depth > 0;
      if (depth === 0) jumps[i].setAttribute("aria-current", "true");
      else jumps[i].removeAttribute("aria-current");
    });
    name.textContent = `${nameOf(cards[current])}, `;
    position.textContent = `${current + 1} of ${cards.length}`;
  }

  // Runs the last step of a move after its animation. Another move that starts
  // early finishes this one first, so fast clicks are never lost.
  function after(delay, step) {
    finish = () => {
      clearTimeout(timer);
      finish = null;
      step();
    };
    timer = setTimeout(finish, delay);
  }

  function land(card) {
    cards.forEach((other) => other.classList.toggle("landed", other === card));
  }

  function go(next, direction = 1) {
    finish?.();
    if (next === current) return;
    const leaving = cards[current];
    current = next;
    show();
    if (stillness.matches) return;

    leaving.style.setProperty("--direction", direction);
    leaving.classList.add("leaving");
    land(cards[current]);
    after(FLY_OUT, () => leaving.classList.remove("leaving"));
  }

  function back() {
    finish?.();
    const previous = at(current - 1);
    const arrive = () => {
      cards[previous].classList.remove("rising");
      current = previous;
      show();
    };
    if (stillness.matches) {
      arrive();
      return;
    }

    cards[previous].classList.add("rising");
    after(RISE, () => {
      arrive();
      land(cards[current]);
    });
  }

  function release(completed) {
    if (!drag) return;
    const { card, x, y, started } = drag;
    drag = null;
    card.classList.remove("dragging");
    card.style.translate = "";
    card.style.rotate = "";
    if (!completed) return;

    const distance = Math.abs(x);
    const flicked = distance > FLICK_DISTANCE && distance / Math.max(1, performance.now() - started) > FLICK_SPEED;
    const tapped = distance < TAP_DISTANCE && Math.abs(y) < TAP_DISTANCE;
    if (distance > SWIPE_DISTANCE || flicked || tapped) go(at(current + 1), x < 0 ? -1 : 1);
  }

  list.addEventListener("pointerdown", (event) => {
    const card = event.target.closest("li");
    if (!event.isPrimary || event.button !== 0 || event.target.closest("a")) return;
    finish?.();
    if (card !== cards[current]) return;
    drag = { card, startX: event.clientX, startY: event.clientY, x: 0, y: 0, started: performance.now() };
    card.setPointerCapture(event.pointerId);
    card.classList.add("dragging");
  });
  list.addEventListener("pointermove", (event) => {
    if (!drag || !event.isPrimary) return;
    drag.x = event.clientX - drag.startX;
    drag.y = event.clientY - drag.startY;
    drag.card.style.translate = `${drag.x}px ${drag.y * 0.25}px`;
    drag.card.style.rotate = `${drag.x * 0.035}deg`;
  });
  list.addEventListener("pointerup", () => release(true));
  // The browser cancels the drag when a touch turns into a scroll.
  list.addEventListener("pointercancel", () => release(false));

  show();
  list.after(controls, index);
  list.closest(".inner").classList.add("has-deck");
}

document.querySelectorAll("[data-deck]").forEach(buildDeck);
