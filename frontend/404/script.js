const root = document.documentElement;
const say = document.querySelector(".say");
const what = say.querySelector(".what");
const live = say.querySelector("[aria-live]");
const autoButton = say.querySelector('[data-action="auto"]');
const skipButton = say.querySelector('[data-action="skip"]');
const ok = document.querySelector(".confirm .button");

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const CHARS_PER_SECOND = 45;
const START_DELAY = reducedMotion ? 0 : 1000;

// ---------- Sounds (gui/sfx from the game) ----------

const sounds = {
  hover: new Audio("/assets/404/hover.mp3"),
  select: new Audio("/assets/404/select.mp3"),
};

function play(name) {
  const sound = sounds[name];
  sound.currentTime = 0;
  // Browsers refuse audio until the visitor has interacted; that's fine.
  sound.play().catch(() => {});
}

// ---------- What Monika says ----------

function storage(fn) {
  try {
    return fn(window.localStorage);
  } catch {
    return null;
  }
}

function missingPath() {
  let path = location.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep it encoded if it isn't valid UTF-8.
  }
  return path.length > 40 ? `${path.slice(0, 39)}…` : path;
}

function script() {
  const visits =
    storage((s) => {
      const n = Number(s.getItem("404-visits")) + 1;
      s.setItem("404-visits", String(n));
      return n;
    }) ?? 1;
  const path = missingPath();
  const hour = new Date().getHours();

  if (visits === 1) {
    return [
      "Oh! Hi there~",
      `You were looking for "${path}", weren't you?`,
      "I went through every file on this server for you. It isn't here.",
      "I could write it myself, you know. I've gotten pretty good at editing files...",
      "But then you'd just go off and read it, instead of staying here with me.",
      ...(hour < 5
        ? ["Also, it's really late. Don't stay up too long, okay?"]
        : []),
      "Ahaha~ I'm only teasing. Here, let me show you the way out.",
    ];
  }

  if (visits === 2) {
    return [
      "Oh, you're back!",
      `"${path}" doesn't exist either, by the way.`,
      "You're not getting lost on purpose just to see me... are you?",
      "Ahaha~ I don't mind. Here.",
    ];
  }

  return [
    "Again?",
    `"${path}"... That makes ${visits} times now. Not that I'm counting.`,
    "I'm starting to think you like it here.",
    "That's okay. I like it when you visit.",
  ];
}

// ---------- Dialogue ----------

const lines = script();
let index = -1;
let line = "";
let shown = 0;
let typingStart = 0;
let frame = 0;
let autoMode = false;
let autoTimer = 0;
let finished = false;
let started = false;

function render() {
  const revealed = document.createElement("span");
  revealed.textContent = line.slice(0, shown);
  // The rest is laid out but invisible, so words don't jump between lines.
  const rest = document.createElement("span");
  rest.className = "unrevealed";
  rest.textContent = line.slice(shown);
  what.replaceChildren(revealed, rest);
}

function type(now) {
  shown = Math.min(
    line.length,
    Math.floor(((now - typingStart) / 1000) * CHARS_PER_SECOND),
  );
  render();
  if (shown < line.length) {
    frame = requestAnimationFrame(type);
  } else {
    lineDone();
  }
}

function lineDone() {
  cancelAnimationFrame(frame);
  shown = line.length;
  render();
  say.classList.add("done");
  scheduleAuto();
}

function scheduleAuto() {
  clearTimeout(autoTimer);
  if (autoMode && say.classList.contains("done")) {
    autoTimer = setTimeout(advance, 1200 + line.length * 30);
  }
}

function showLine(text) {
  line = text;
  live.textContent = text;
  say.classList.remove("done");
  if (reducedMotion) {
    lineDone();
    return;
  }
  shown = 0;
  render();
  typingStart = performance.now();
  frame = requestAnimationFrame(type);
}

function advance() {
  if (finished || !started) return;
  clearTimeout(autoTimer);
  if (index >= 0 && shown < line.length) {
    // First click on a line that is still typing just finishes it.
    lineDone();
    return;
  }
  index += 1;
  if (index < lines.length) {
    showLine(lines[index]);
  } else {
    showPopup();
  }
}

function showPopup() {
  if (finished) return;
  finished = true;
  cancelAnimationFrame(frame);
  clearTimeout(autoTimer);
  say.classList.add("gone");
  setTimeout(
    () => {
      say.hidden = true;
      root.classList.add("popup");
      ok.focus({ preventDefault: true, focusVisible: false });
    },
    reducedMotion ? 0 : 300,
  );
}

function goHome() {
  play("select");
  setTimeout(() => (location.href = ok.href), 150);
}

// ---------- Input ----------

say.addEventListener("click", (e) => {
  if (e.target.closest(".quick")) return;
  advance();
});

autoButton.addEventListener("click", () => {
  play("select");
  autoMode = !autoMode;
  autoButton.setAttribute("aria-pressed", String(autoMode));
  if (autoMode && say.classList.contains("done")) advance();
});

skipButton.addEventListener("click", () => {
  play("select");
  showPopup();
});

for (const el of [autoButton, skipButton, ok]) {
  el.addEventListener("mouseenter", () => play("hover"));
}

ok.addEventListener("click", (e) => {
  e.preventDefault();
  goHome();
});

document.addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (finished) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      goHome();
    }
    return;
  }
  if (e.target.closest?.(".quick")) return;
  if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
    e.preventDefault();
    advance();
  } else if (e.key === "Escape") {
    showPopup();
  }
});

// The whole screen advances the dialogue, not just the textbox.
document.addEventListener("click", (e) => {
  if (finished || say.contains(e.target)) return;
  advance();
});

autoButton.setAttribute("aria-pressed", "false");
setTimeout(() => {
  say.hidden = false;
  started = true;
  advance();
}, START_DELAY);
