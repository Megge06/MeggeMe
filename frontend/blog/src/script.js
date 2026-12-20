const win = document.getElementById("post-window");
const blogWindow = document.getElementById("blog-window");
const ameWindow = document.getElementById("ame-window");
const blogWindowTitle = document.getElementById("blog-window-title");
const originalListHTML = win.innerHTML;
const listDocumentTitle = document.title;
const listWindowTitle = blogWindowTitle.textContent;
const compactLayoutQuery = window.matchMedia(
  "(max-width: 760px), (orientation: landscape) and (max-height: 600px)",
);
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const windows = [blogWindow, ameWindow];
let activePostRequest;

function taskbarHeight() {
  const taskbar = document.querySelector(".taskbar");
  return taskbar && taskbar.offsetParent !== null ? taskbar.offsetHeight : 0;
}

// Windows move by their title bar and stay inside the screen above the taskbar
function enableDragging(el) {
  if (!el) return;

  let dragging = false;
  let startX = 0,
    startY = 0;
  let currentX = 0,
    currentY = 0;

  let bounds;

  function beginDrag(event) {
    if (
      compactLayoutQuery.matches ||
      el.classList.contains("is-maximized") ||
      !event.isPrimary ||
      event.button !== 0 ||
      !event.target.closest(".window-titlebar") ||
      event.target.closest("button")
    ) return;
    const rect = el.getBoundingClientRect();

    startX = event.clientX - currentX;
    startY = event.clientY - currentY;
    bounds = {
      left: currentX - rect.left,
      right: currentX + window.innerWidth - rect.right,
      top: currentY - rect.top,
      bottom: currentY + window.innerHeight - taskbarHeight() - rect.bottom,
    };
    dragging = true;
    el.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function moveDrag(event) {
    if (!dragging || !event.isPrimary) return;

    currentX = Math.max(bounds.left, Math.min(event.clientX - startX, bounds.right));
    currentY = Math.max(bounds.top, Math.min(event.clientY - startY, bounds.bottom));
    el.style.transform = `translate(${currentX}px, ${currentY}px)`;
  }

  el.addEventListener("pointerdown", beginDrag);
  el.addEventListener("pointermove", moveDrag);
  el.addEventListener("lostpointercapture", () => {
    dragging = false;
  });

  window.addEventListener("resize", () => {
    currentX = 0;
    currentY = 0;
    dragging = false;
    el.style.removeProperty("transform");
  });
}

windows.forEach(enableDragging);

let zIndexCounter = 10;

function taskButtonFor(windowEl) {
  return document.querySelector(`.task[data-window="${windowEl.id}"]`);
}

// Like the game: the front window gets the colored frame, the others go grey
function focusWindow(windowEl) {
  if (!windowEl || windowEl.hidden) return;
  zIndexCounter++;
  windowEl.style.zIndex = zIndexCounter;
  windows.forEach((other) => {
    const active = other === windowEl;
    other.classList.toggle("is-active", active);
    taskButtonFor(other)?.setAttribute("aria-pressed", String(active && !other.hidden));
  });
}

function minimizeWindow(windowEl) {
  windowEl.hidden = true;
  taskButtonFor(windowEl)?.setAttribute("aria-pressed", "false");
  const next = windows.find((other) => !other.hidden);
  if (next) focusWindow(next);
}

function restoreWindow(windowEl) {
  windowEl.hidden = false;
  focusWindow(windowEl);
}

function toggleMaximize(windowEl) {
  const maximized = windowEl.classList.toggle("is-maximized");
  windowEl
    .querySelector('[data-action="maximize"]')
    ?.setAttribute("aria-pressed", String(maximized));
  focusWindow(windowEl);
}

windows.forEach((windowEl) => {
  windowEl.addEventListener("pointerdown", () => focusWindow(windowEl));
  windowEl.addEventListener("focusin", () => focusWindow(windowEl));

  windowEl.querySelector(".window-titlebar").addEventListener("dblclick", (event) => {
    if (event.target.closest("button") || compactLayoutQuery.matches) return;
    if (windowEl.querySelector('[data-action="maximize"]')) toggleMaximize(windowEl);
  });

  windowEl.querySelectorAll(".window-button").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "maximize") {
        toggleMaximize(windowEl);
      } else if (action === "minimize") {
        minimizeWindow(windowEl);
      } else if (action === "close") {
        if (windowEl !== blogWindow) {
          minimizeWindow(windowEl);
        } else if (win.querySelector(".post-header")) {
          loadList();
        } else {
          window.location.href = "/";
        }
      }
    });
  });
});

document.querySelectorAll(".task").forEach((task) => {
  task.addEventListener("click", () => {
    const windowEl = document.getElementById(task.dataset.window);
    if (!windowEl) return;
    if (windowEl.hidden) {
      restoreWindow(windowEl);
    } else if (windowEl.classList.contains("is-active")) {
      minimizeWindow(windowEl);
    } else {
      focusWindow(windowEl);
    }
  });
});

focusWindow(blogWindow);

// Start menu
const startButton = document.getElementById("start-button");
const startMenu = document.getElementById("start-menu");

function setStartMenu(open) {
  startMenu.hidden = !open;
  startButton.setAttribute("aria-expanded", String(open));
  if (open) startMenu.querySelector("a")?.focus();
}

startButton?.addEventListener("click", () => setStartMenu(startMenu.hidden));

document.addEventListener("pointerdown", (event) => {
  if (startMenu && !startMenu.hidden && !event.target.closest(".start")) {
    setStartMenu(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && startMenu && !startMenu.hidden) {
    setStartMenu(false);
    startButton.focus();
  }
});

// Taskbar clock
const clock = document.getElementById("taskbar-time");

function updateClock() {
  if (!clock) return;
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  clock.textContent = time;
  clock.dateTime = now.toISOString();
}

updateClock();
setInterval(updateClock, 15000);

async function loadPost(postUrl, event, pushState = true) {
  if (event) event.preventDefault();
  const url = toBlogPostPath(postUrl);
  if (!url) return;
  activePostRequest?.abort();
  const request = new AbortController();
  activePostRequest = request;
  win.setAttribute("aria-busy", "true");
  win.querySelector(".load-error")?.remove();

  try {
    const res = await fetch(url, { signal: request.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, "text/html");
    const header = doc.querySelector(".post-header");
    const content = doc.querySelector(".post-content");
    const button = doc.querySelector(".post-list-button");
    if (!header || !content) throw new Error("Invalid post response");

    win.innerHTML = "";
    const adoptedHeader = document.adoptNode(header);
    const adoptedContent = document.adoptNode(content);
    win.appendChild(adoptedHeader);
    win.appendChild(adoptedContent);

    // Decode so deep links and clicks from the list store comments under the same slug
    const slug = decodeURIComponent(url.split("/")[2]);
    const commentsDiv = document.createElement("div");
    commentsDiv.className = "comments-section";
    adoptedContent.appendChild(commentsDiv);

    loadComments(commentsDiv, slug, url);
    if (button) win.appendChild(document.adoptNode(button));
    win.scrollTop = 0;

    const postTitle = adoptedHeader.querySelector(".post-title");
    if (postTitle) {
      const titleText = postTitle.textContent.trim();
      document.title = `${titleText} - Megge's Blog`;
      blogWindowTitle.textContent = titleText;
      postTitle.tabIndex = -1;
      postTitle.focus({ preventScroll: true });
    }
    restoreWindow(blogWindow);
    ameReact("talk");

    if (pushState) {
      history.pushState({ type: "post", url: url }, "", url);
    }
  } catch (err) {
    if (err.name === "AbortError") return;

    const errorMessage = document.createElement("p");
    errorMessage.className = "load-error";
    errorMessage.setAttribute("role", "alert");
    errorMessage.textContent = "The blog post could not be loaded.";
    win.prepend(errorMessage);
    console.error("Failed to load post:", err);
  } finally {
    if (activePostRequest === request) {
      win.setAttribute("aria-busy", "false");
    }
  }
}

async function loadComments(container, slug, url) {
  container.innerHTML = `<h3>Comments & Mentions</h3><div class="comments-list"><span class="loading-spinner" aria-hidden="true"></span>Loading...</div>`;

  const formHtml = `
    <form class="comment-form">
      <h4>Leave a Comment</h4>
      <div class="form-group">
        <label for="comment-name">Name</label>
        <input type="text" id="comment-name" name="name" required maxlength="50" placeholder="Your name..." />
      </div>
      <div class="form-group">
        <label for="comment-message">Message</label>
        <textarea id="comment-message" name="message" required maxlength="1000" placeholder="Type your comment..."></textarea>
      </div>
      <div class="comment-error" style="display: none;"></div>
      <button type="submit" class="comment-submit-btn">Send</button>
    </form>
  `;

  const formTemp = document.createElement("div");
  formTemp.innerHTML = formHtml;
  const form = formTemp.querySelector("form");
  container.appendChild(form);

  const listDiv = container.querySelector(".comments-list");
  const errorDiv = form.querySelector(".comment-error");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorDiv.style.display = "none";
    const nameInput = form.querySelector("#comment-name");
    const messageInput = form.querySelector("#comment-message");
    const submitBtn = form.querySelector(".comment-submit-btn");

    const body = {
      post_slug: slug,
      name: nameInput.value.trim(),
      message: messageInput.value.trim(),
    };

    if (!body.name || !body.message) {
      errorDiv.textContent = "Please fill in all fields.";
      errorDiv.style.display = "block";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        form.reset();
        ameReact("positive");
        await fetchAndRenderComments(listDiv, slug, url);
      } else {
        const text = await res.text();
        errorDiv.textContent = text || "Failed to submit comment.";
        errorDiv.style.display = "block";
      }
    } catch (err) {
      errorDiv.textContent = "Network error. Please try again.";
      errorDiv.style.display = "block";
      console.error(err);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send";
    }
  });

  await fetchAndRenderComments(listDiv, slug, url);
}

async function fetchLocalComments(slug) {
  try {
    const res = await fetch(`/api/comments?post=${encodeURIComponent(slug)}`);
    return res.ok ? await res.json() : [];
  } catch (err) {
    console.error("Local comments fetch failed:", err);
    return [];
  }
}

async function fetchWebmentions(targetUrl) {
  try {
    const res = await fetch(
      `https://webmention.io/api/mentions.jf2?target=${encodeURIComponent(targetUrl)}`,
    );
    if (res.ok) {
      const data = await res.json();
      return data.children || [];
    }
    return [];
  } catch (err) {
    console.error("Webmentions fetch failed:", err);
    return [];
  }
}

async function fetchAndRenderComments(listDiv, slug, url) {
  listDiv.innerHTML =
    '<span class="loading-spinner" aria-hidden="true"></span>Loading interactions...';

  const targetUrl = new URL(url, window.location.origin).href;

  const [localComments, webmentions] = await Promise.all([
    fetchLocalComments(slug),
    fetchWebmentions(targetUrl),
  ]);

  listDiv.innerHTML = "";

  if (localComments.length === 0 && webmentions.length === 0) {
    listDiv.innerHTML = "<p>No comments yet. Be the first!</p>";
    return;
  }

  const replies = [];
  const likes = [];
  const reposts = [];

  webmentions.forEach((wm) => {
    const propertyType = wm["wm-property"];
    if (propertyType === "like-of") {
      likes.push(wm);
    } else if (propertyType === "repost-of") {
      reposts.push(wm);
    } else if (
      propertyType === "in-reply-to" ||
      propertyType === "mention-of"
    ) {
      replies.push(wm);
    }
  });

  if (likes.length > 0 || reposts.length > 0) {
    const interactionsBox = document.createElement("div");
    interactionsBox.className = "wm-interactions-box";

    if (likes.length > 0) {
      const likesRow = document.createElement("div");
      likesRow.className = "wm-interaction-row";
      likesRow.innerHTML = `<span class="wm-interaction-label">Likes (${likes.length}):</span> `;
      likes.forEach((like) => {
        const link = document.createElement("a");
        link.href = like.author && like.author.url ? like.author.url : like.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const img = document.createElement("img");
        img.src =
          like.author && like.author.photo
            ? like.author.photo
            : "../assets/images/icon_cho.png";
        img.alt = like.author && like.author.name ? like.author.name : "Like";
        img.title = like.author && like.author.name ? like.author.name : "Like";
        img.className = "wm-mini-avatar";

        link.appendChild(img);
        likesRow.appendChild(link);
      });
      interactionsBox.appendChild(likesRow);
    }

    if (reposts.length > 0) {
      const repostsRow = document.createElement("div");
      repostsRow.className = "wm-interaction-row";
      repostsRow.innerHTML = `<span class="wm-interaction-label">Reposts (${reposts.length}):</span> `;
      reposts.forEach((repost) => {
        const link = document.createElement("a");
        link.href =
          repost.author && repost.author.url ? repost.author.url : repost.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const img = document.createElement("img");
        img.src =
          repost.author && repost.author.photo
            ? repost.author.photo
            : "../assets/images/icon_cho.png";
        img.alt =
          repost.author && repost.author.name ? repost.author.name : "Repost";
        img.title =
          repost.author && repost.author.name ? repost.author.name : "Repost";
        img.className = "wm-mini-avatar";

        link.appendChild(img);
        repostsRow.appendChild(link);
      });
      interactionsBox.appendChild(repostsRow);
    }

    listDiv.appendChild(interactionsBox);
  }

  const normalizedReplies = [
    ...localComments.map((c) => ({
      source: "local",
      name: c.name,
      date: new Date(c.date),
      message: c.message,
      avatar: null,
      url: null,
    })),
    ...replies.map((r) => ({
      source: "webmention",
      name: r.author && r.author.name ? r.author.name : "Anonymous",
      date: new Date(r.published || r["wm-received"]),
      message: r.content
        ? r.content.text || r.content.html || "Mentioned this page."
        : "Mentioned this page.",
      avatar: r.author && r.author.photo ? r.author.photo : null,
      url: r.author && r.author.url ? r.author.url : r.url,
    })),
  ];

  normalizedReplies.sort((a, b) => a.date - b.date);

  normalizedReplies.forEach((reply) => {
    const card = document.createElement("div");
    card.className = "comment-card";
    if (reply.source === "webmention") {
      card.classList.add("webmention-card");
    }

    const header = document.createElement("div");
    header.className = "comment-header";

    const nameSpan = document.createElement("span");
    nameSpan.className = "comment-name";

    if (reply.avatar) {
      const avatarImg = document.createElement("img");
      avatarImg.className = "comment-avatar-mini";
      avatarImg.src = reply.avatar;
      avatarImg.alt = "";
      nameSpan.appendChild(avatarImg);
    }

    const nameText = document.createElement("span");
    nameText.textContent = reply.name;
    nameSpan.appendChild(nameText);

    if (reply.url) {
      const link = document.createElement("a");
      link.href = reply.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "comment-webmention-link";
      link.textContent = " [web]";
      nameSpan.appendChild(link);
    }

    const dateSpan = document.createElement("span");
    dateSpan.className = "comment-date";
    dateSpan.textContent = reply.date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    header.appendChild(nameSpan);
    header.appendChild(dateSpan);

    const msgDiv = document.createElement("div");
    msgDiv.className = "comment-message";

    msgDiv.textContent = reply.message;

    card.appendChild(header);
    card.appendChild(msgDiv);
    listDiv.appendChild(card);
  });
}

function loadList(event = null, pushState = true) {
  if (event) event.preventDefault();
  activePostRequest?.abort();
  activePostRequest = undefined;
  win.setAttribute("aria-busy", "false");
  win.innerHTML = originalListHTML;
  win.scrollTop = 0;
  document.title = listDocumentTitle;
  blogWindowTitle.textContent = listWindowTitle;
  if (pushState) {
    history.pushState({ type: "list" }, "", "/blog/");
  }
  const heading = win.querySelector("h1");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

// Ame plays the game's own stream animations. Each clip is a horizontal strip of
// 348x227 frames plus the keyframe timeline read from the game's AnimationClip.
const ameSprite = document.getElementById("ame");
const ameClips = window.AME_ANIMATIONS || {};
let ameToken = 0;

const ameActivities = {
  noon: ["game", "nail", "handspinner", "headphone", "comic", "egosearching", "tv", "selfie", "voice", "happy"],
  evening: ["game", "nail", "handspinner", "headphone", "comic", "egosearching", "tv", "movie", "smile", "happy"],
  night: ["sleep", "sleep", "movie", "movie", "comic", "egosearching", "game", "headphone"],
};

function showAmeFrame(name, frame) {
  const clip = ameClips[name];
  if (!ameSprite || !clip) return;
  ameSprite.style.backgroundImage = `url("${window.AME_ASSETS_PATH}${name}.webp")`;
  ameSprite.style.backgroundSize = `${clip.frames * 100}% 100%`;
  const x = clip.frames > 1 ? (frame / (clip.frames - 1)) * 100 : 0;
  ameSprite.style.backgroundPosition = `${x}% 0`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

// Resolves true when the clip finished, false when something else took over
async function playAmeClip(name, loops, token) {
  const clip = ameClips[name];
  if (!clip) return token === ameToken;
  for (let loop = 0; loop < loops; loop++) {
    const start = performance.now();
    for (const [time, frame] of clip.timeline) {
      await wait(start + time * 1000 - performance.now());
      if (token !== ameToken) return false;
      showAmeFrame(name, frame);
    }
    await wait(start + clip.duration * 1000 - performance.now());
    if (token !== ameToken) return false;
  }
  return true;
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

async function ameRoutine(token) {
  while (token === ameToken) {
    if (!(await playAmeClip("idle", 2 + Math.floor(Math.random() * 2), token))) return;
    const timeOfDay = document.documentElement.dataset.timeOfDay || "noon";
    const activity = randomItem(ameActivities[timeOfDay] || ameActivities.noon);
    const loops = Math.max(1, Math.min(6, Math.round(10 / ameClips[activity].duration)));
    if (!(await playAmeClip(activity, loops, token))) return;
  }
}

function ameReact(name) {
  if (!ameSprite || !ameClips[name]) return;
  const token = ++ameToken;
  if (reducedMotionQuery.matches) {
    const timeline = ameClips[name].timeline;
    showAmeFrame(name, timeline[timeline.length - 1][1]);
    setTimeout(() => {
      if (token === ameToken) showAmeFrame("idle", 0);
    }, 1500);
    return;
  }
  playAmeClip(name, 1, token).then((finished) => {
    if (finished) ameRoutine(token);
  });
}

function startAme() {
  if (!ameSprite) return;
  // Fetch every strip up front so switching clips never flashes an empty room
  Object.keys(ameClips).forEach((name) => {
    new Image().src = `${window.AME_ASSETS_PATH}${name}.webp`;
  });
  const token = ++ameToken;
  showAmeFrame("idle", 0);
  if (!reducedMotionQuery.matches) ameRoutine(token);
}

ameSprite?.addEventListener("click", () => ameReact("positive"));
reducedMotionQuery.addEventListener("change", startAme);
startAme();

// Only accept same-origin blog post paths, so ?post= can't pull in markup from another site
function toBlogPostPath(value) {
  if (!value) return null;
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    // Exactly /blog/<slug>/, and the decoded slug can't hide separators or dot segments
    // (nginx decodes %2f before routing, so /blog/..%2fapi/x would otherwise reach /api/)
    const match = target.pathname.match(/^\/blog\/([^/]+)\/$/);
    if (!match) return null;
    const slug = decodeURIComponent(match[1]);
    if (slug === "." || slug === ".." || /[/\\]/.test(slug)) return null;
    return target.pathname;
  } catch {
    return null;
  }
}

// Handle back/forward browser buttons
window.addEventListener("popstate", (e) => {
  if (e.state && e.state.type === "post") {
    loadPost(e.state.url, null, false);
  } else {
    loadList(null, false);
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const postPath = toBlogPostPath(params.get("post"));
  if (postPath) {
    loadPost(postPath, null, false);
    history.replaceState({ type: "post", url: postPath }, "", postPath);
  }
});
