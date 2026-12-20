// The game's UI click (minecraft:ui.button.click), played at its in-game
// volume. Safari before 18.4 can't decode Ogg Vorbis, so fall back to MP3.
const click = new Audio();
click.src = click.canPlayType('audio/ogg; codecs="vorbis"')
  ? "../assets/links/click.ogg"
  : "../assets/links/click.mp3";
click.volume = 0.25;

for (const button of document.querySelectorAll(".mc-button")) {
  button.addEventListener("click", () => {
    click.currentTime = 0;
    click.play().catch(() => {});
  });
}

// Splash text, picked at random on every visit like the title screen.
const SPLASHES = [
  "Megge was here!",
  "Hello, World!",
  "Works on my machine!",
  "Written in Go!",
  "Open source!",
  "Star it on GitHub!",
  "Pixel perfect!",
  "Under construction!",
  "Works in any browser!",
  "Part of the IndieWeb!",
  "Also try the blog!",
  "Also try the photos!",
  "Sign the guestbook!",
  "Subscribe via Atom!",
  "404: splash not found",
  "Made in Germany!",
  "Guten Tag!",
  "Not made by Mojang!",
  "Touch grass blocks!",
  "Just one more turn!",
  "One more episode!",
  "Objection!",
  "I have a plan!",
  "Good grief.",
  "Is this a reference?",
  "Reload for more!",
  "It's a feature!",
  "Turn it off and on!",
  "Achievement unlocked!",
  "Sub or dub?",
  "To be continued...",
  "Ask me anything!",
  "Now 100% more yellow!",
];

function dailySplash(now) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  if (month === 12 && day >= 24 && day <= 26) return "Merry Christmas!";
  if (month === 1 && day === 1) return "Happy new year!";
  if (month === 10 && day === 31) return "Spooky!";
  return null;
}

function randomSplash() {
  let last = null;
  try {
    last = sessionStorage.getItem("splash");
  } catch {
    // Storage blocked: repeats are fine.
  }
  const options = SPLASHES.filter((text) => text !== last);
  const text = options[Math.floor(Math.random() * options.length)];
  try {
    sessionStorage.setItem("splash", text);
  } catch {
    // Storage blocked: repeats are fine.
  }
  return text;
}

const splash = document.querySelector(".title-splash");
if (splash) {
  splash.textContent = dailySplash(new Date()) ?? randomSplash();

  // The game shrinks long splashes and enlarges short ones, scaling by
  // 1 / (width + 32) in GUI pixels. The font is 8 GUI pixels per em, so an
  // 8px canvas measurement gives that width directly.
  document.fonts.load("8px minecraft").then(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = "8px minecraft";
    const width = (text) => ctx.measureText(text).width;
    const scale =
      (width("Megge was here!") + 32) / (width(splash.textContent) + 32);
    splash.style.setProperty(
      "--splash-scale",
      Math.min(1.25, Math.max(0.6, scale)).toFixed(3),
    );
  });
}
