// Keep links direct. The venue is a separate toggle for readers using touch.
const panel = document.querySelector("#glance");
const art = document.querySelector("#motifs").content;
const drawing = panel.querySelector("svg");
const copy = panel.querySelector("button");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const papers = new Map();
let current;
let anchor;
let timer;

function hide() {
  clearTimeout(timer);
  current?.setAttribute("aria-expanded", "false");
  current = null;
  panel.hidden = true;
  drawing.replaceChildren();
}

function show(link, paper) {
  hide();
  current = link;
  link.setAttribute("aria-expanded", "true");
  const label = paper.querySelector(".venue").textContent;
  copy.textContent = "Copy citation";
  copy.hidden = !navigator.clipboard;
  copy.onclick = async () => {
    const title = paper.querySelector("h3 a");
    const authors = paper.querySelector(".paper-authors").textContent.replaceAll("*", "");
    const venue = paper.querySelector(".paper-meta").firstChild.textContent.trim();
    const year = paper.querySelector("time").textContent;
    try {
      await navigator.clipboard.writeText(authors + ". " + title.textContent + ". " + venue + ", " + year + ". " + title.href);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy unavailable";
    }
  };
  panel.querySelector("small").textContent = label;
  panel.querySelector("p").textContent = paper.dataset.summary;
  const group = art.getElementById(paper.dataset.art).cloneNode(true);
  drawing.replaceChildren(group);
  panel.hidden = false;
  drawing.setCurrentTime(reduced.matches ? 3 : 0);
  anchor = link.getBoundingClientRect();
  const box = link.matches(".venue") ? paper.querySelector("h3").getBoundingClientRect() : anchor;
  const gap = 8;
  const x = Math.min(innerWidth - panel.offsetWidth - 12, Math.max(12, box.left));
  const y = box.bottom + gap + panel.offsetHeight < innerHeight - 12
    ? box.bottom + gap : box.top - gap - panel.offsetHeight;
  panel.style.left = x + "px";
  panel.style.top = Math.max(8, y) + "px";
}

function dismissSoon() {
  clearTimeout(timer);
  timer = setTimeout(hide, 140);
}

function attach(link, paper) {
  link.setAttribute("aria-controls", "glance");
  link.setAttribute("aria-expanded", "false");
  link.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    timer = setTimeout(() => show(link, paper), 220);
  });
  link.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") dismissSoon();
  });
  link.addEventListener("focus", () => {
    if (link.matches(":focus-visible")) show(link, paper);
  });
  link.addEventListener("blur", event => { if (current === link && !panel.contains(event.relatedTarget)) hide(); });
}

if (document.body.classList.contains("reader")) {
  for (const paper of document.querySelectorAll("#papers article")) {
    const link = paper.querySelector("h3 a");
    const venue = paper.querySelector(".venue");
    const button = document.createElement("button");
    button.className = venue.className;
    button.setAttribute("aria-label", "Preview " + link.textContent);
    button.append(...venue.childNodes);
    venue.replaceWith(button);
    button.onclick = () => current === button ? hide() : show(button, paper);
    papers.set(link.href, paper);
    attach(link, paper);
    attach(button, paper);
  }
  for (const link of document.querySelectorAll(".cv-line a, .sources a")) {
    const paper = papers.get(link.href);
    if (paper) attach(link, paper);
  }
  copy.addEventListener("blur", hide);
  panel.addEventListener("pointerenter", () => clearTimeout(timer));
  panel.addEventListener("pointerleave", dismissSoon);
  document.addEventListener("pointerdown", event => {
    if (!panel.contains(event.target) && !current?.contains(event.target)) hide();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") hide();
  });
  document.addEventListener("scroll", event => {
    if (!current || panel.contains(event.target)) return;
    const rect = current.getBoundingClientRect();
    // A native snap can make a final subpixel correction after hover.
    if (Math.abs(rect.left - anchor.left) > 3 || Math.abs(rect.top - anchor.top) > 3) hide();
  }, true);
  window.addEventListener("resize", hide);
}
