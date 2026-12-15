import {createTour} from "./tour.js";

const main = document.querySelector("#main");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const research = document.querySelector("#research");
const papers = document.querySelector("#papers");
const publications = document.querySelector("#publications");
const cv = document.querySelector("#cv");
const views = [document.querySelector(".intro"), research, publications, cv];
const search = publications.querySelector("input");
const toggle = publications.querySelector(".more");
const result = publications.querySelector(".search-result");
const footer = document.querySelector(".reader-footer");
const pager = footer.querySelector(".pager");
const earlier = pager.querySelector(".earlier");
const later = pager.querySelector(".later");

// In older browsers leave the complete, linear document and ordinary links intact.
if (window.SVGAnimateElement && window.HTMLDialogElement && HTMLDialogElement.prototype.showModal &&
    main.replaceChildren && window.ResizeObserver &&
    reduced.addEventListener && CSS.supports("scroll-snap-type", "y mandatory") &&
    CSS.supports("aspect-ratio", "1")) {
  setupReader();
}

function setupReader() {
  const showResearch = createTour(reduced);
  const nav = [...document.querySelectorAll("nav a")];
  const abacus = document.querySelector(".abacus");
  const labels = ["Profile", ...nav.map(a => a.textContent)];
  const ids = ["top", ...views.slice(1).map(section => section.id)];
  const allPapers = toggle.innerHTML;
  const records = [...papers.children];
  const bibliography = new Map(records.map(item => [item, (item.textContent + " " + item.dataset.summary).toLowerCase()]));
  const resume = cv.querySelector(".cv-body");
  let expanded = false;
  let active = -1;
  let destination;
  let settled;

  // A title can migrate from the bibliography to the same entry in the CV.
  for (const [index, item] of records.entries()) {
    const link = item.querySelector("h3 a");
    const counterpart = [...cv.querySelectorAll(".cv-line a")].find(a => a.href === link.href);
    if (counterpart) {
      link.style.setProperty("--title-key", "paper-" + index);
      counterpart.style.setProperty("--title-key", "paper-" + index);
    }
  }

  // Minimize squared unused height, preserving reading order. The same
  // partition handles intact CV sections and individual bibliography entries.
  function partition(items, sizes, height) {
    const cost = [0];
    const start = [];
    for (let end = 1; end <= sizes.length; end++) {
      let room = height;
      cost[end] = Infinity;
      for (let i = end - 1; i >= 0; i--) {
        room -= sizes[i];
        if (room < 0 && i < end - 1) break;
        const score = cost[i] + room ** 2;
        if (score < cost[end]) {
          cost[end] = score;
          start[end] = i;
        }
      }
    }
    const leaves = [];
    for (let end = sizes.length; end > 0; end = start[end]) {
      const leaf = document.createElement("div");
      leaf.className = "leaf";
      leaf.append(...items.slice(start[end], end));
      leaves.unshift(leaf);
    }
    return leaves;
  }

  const sections = [...resume.children];
  function layoutCV() {
    if (window.matchMedia("print").matches) return;
    const anchor = [...resume.children].find(page =>
      page.getBoundingClientRect().right > resume.getBoundingClientRect().left + 1
    )?.querySelector("section");
    resume.replaceChildren(...sections);
    const sizes = sections.map(section => section.getBoundingClientRect().height);
    const pages = partition(sections, sizes, resume.clientHeight);
    resume.append(...pages);
    resume.scrollLeft = Math.max(0, pages.findIndex(page => page.contains(anchor))) * pageWidth(resume);
    updatePager();
  }

  function paginate(anchor) {
    const items = records.filter(paper => !paper.hidden);
    papers.classList.add("measuring");
    papers.classList.remove("compact");
    papers.replaceChildren(...records);
    papers.querySelectorAll(".synopsis, .venue svg").forEach(item => item.remove());
    const height = papers.clientHeight;
    if (items.length && papers.scrollHeight > height && !expanded && !search.value) {
      papers.classList.add("compact");
    }
    const sizes = items.map(item => item.getBoundingClientRect().height);
    const leaves = partition(items, sizes, height);
    if (items.length && sizes.reduce((sum, h) => sum + h + 125, 0) < height) {
      for (const item of items) {
        const note = document.createElement("p");
        note.className = "synopsis";
        note.textContent = item.dataset.summary;
        item.querySelector(".paper-meta").before(note);
        const art = document.querySelector("#motifs").content.getElementById(item.dataset.art);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 140 90");
        svg.setAttribute("aria-hidden", "true");
        svg.append(art.cloneNode(true));
        svg.firstChild.removeAttribute("id");
        item.querySelector(".venue").append(svg);
      }
    }
    papers.append(...leaves);
    papers.classList.remove("measuring");
    const index = leaves.findIndex(leaf => leaf.contains(anchor));
    papers.scrollLeft = Math.max(0, index) * pageWidth(papers);
    papers.querySelectorAll(".venue svg").forEach(svg => svg.setCurrentTime(reduced.matches ? 3 : 0));
    updatePager();
  }

  function filter(anchor = null) {
    const query = search.value.trim().toLowerCase();
    const words = query.split(/\s+/);
    let hits = 0;
    for (const record of records) {
      record.hidden = query ? !words.every(w => bibliography.get(record).includes(w))
                            : !expanded && !record.classList.contains("selected");
      if (!record.hidden) hits++;
    }
    if (!hits && query) {
      for (const record of records) record.hidden = !record.classList.contains("selected");
      result.textContent = "No matches. Showing selected papers.";
    } else {
      result.textContent = query ? hits + (hits === 1 ? " result" : " results") : "";
    }
    toggle.innerHTML = query ? "Clear search" : expanded ? "Selected only" : allPapers;
    toggle.setAttribute("aria-expanded", String(expanded || !!query));
    paginate(anchor);
  }

  function pageWidth(list) {
    return list.clientWidth + parseFloat(getComputedStyle(list).columnGap);
  }

  function pages() {
    const list = views[active] === publications ? papers : views[active] === cv ? resume : null;
    if (!list) return null;
    const width = pageWidth(list);
    const count = 1 + Math.round((list.scrollWidth - list.clientWidth) / width);
    return {list, width, count, page: Math.round(list.scrollLeft / width)};
  }

  function updatePager() {
    const info = pages();
    pager.hidden = !info || info.count <= 1;
    if (pager.hidden) return;
    const label = info.list === papers ? "publications" : "CV";
    earlier.setAttribute("aria-label", "Previous " + label + " page");
    later.setAttribute("aria-label", "Next " + label + " page");
    earlier.disabled = info.page === 0;
    later.disabled = info.page >= info.count - 1;
    pager.querySelector("span").textContent = (info.page + 1) + " / " + info.count;
  }

  function turn(delta) {
    const info = pages();
    if (!info) return;
    info.list.scrollTo({left: (info.page + delta) * info.width, behavior: reduced.matches ? "instant" : "smooth"});
  }

  function activate(index, target) {
    if (active === index && !target) return;
    active = index;
    document.body.dataset.view = ids[index];
    nav.forEach((link, i) => {
      if (i + 1 === index) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    const back = footer.querySelector(".back");
    const forward = footer.querySelector(".forward");
    back.href = "#" + ids[Math.max(0, index - 1)];
    back.textContent = index ? "\u2191  " + labels[index - 1] : "";
    back.hidden = !index;
    const next = (index + 1) % views.length;
    forward.href = "#" + ids[next];
    forward.textContent = labels[next] + (next ? "  \u2193" : "  \u2191");
    showResearch(index === 1);
    if (index === 2 && (target === papers || papers.contains(target))) {
      search.value = "";
      expanded = true;
      filter(target);
    }
    updatePager();
  }

  function locationTarget() {
    return document.getElementById(location.hash.slice(1)) || document.body;
  }
  function sectionOf(target) {
    return Math.max(0, views.findIndex(view => view.contains(target)));
  }
  function position(index) {
    return views[index].offsetTop;
  }

  function settle() {
    const y = main.scrollTop;
    const distances = views.map((view, i) => Math.max(0, position(i) - y,
      y + main.clientHeight - position(i) - view.offsetHeight));
    const index = distances.indexOf(Math.min(...distances));
    const target = destination;
    destination = null;
    if (distances[index] > 2) {
      main.scrollTo({top: position(index), behavior:"instant"});
    }
    if (index !== sectionOf(locationTarget())) history.replaceState(null, "", "#" + ids[index]);
    if (active !== index || target) activate(index, target);
  }

  function go(target, instant = false) {
    const index = sectionOf(target);
    destination = target;
    const top = position(index);
    if (instant || reduced.matches || Math.abs(main.scrollTop - top) < 2) {
      main.scrollTo({top, behavior:"instant"});
      scroll();
      settle();
    } else {
      main.scrollTo({top, behavior:"smooth"});
    }
  }

  function navigate(id) {
    const target = document.getElementById(id);
    if (!target) return;
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    const cvChange = (views[active] === cv) !== cv.contains(target);
    if (cvChange && document.startViewTransition && !reduced.matches) {
      document.startViewTransition(() => go(target, true));
    } else go(target);
  }

  // Keep touch scrolling native. Convert a wheel burst into one deliberate turn
  // so trackpad momentum cannot carry a reader across several sections.
  let burst = 0;
  let lastWheel = 0;
  function wheel(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || document.querySelector("dialog[open]") ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const leaf = event.target.closest(".leaf");
    const direction = Math.sign(event.deltaY);
    if (leaf && (direction > 0 ? leaf.scrollTop + leaf.clientHeight < leaf.scrollHeight - 2 : leaf.scrollTop > 2)) return;
    if (views[active].offsetHeight > main.clientHeight + 2 &&
        (direction > 0 ? main.scrollTop + main.clientHeight < position(active) + views[active].offsetHeight - 2 :
                         main.scrollTop > position(active) + 2)) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 175 || Math.sign(burst) !== direction) burst = 0;
    lastWheel = now;
    if (destination || Math.abs(burst) >= 36) return;
    burst += event.deltaY * (event.deltaMode ? 18 : 1);
    if (Math.abs(burst) < 36) return;
    const target = views[active + direction];
    if (target) go(target);
  }

  function scroll() {
    const y = main.scrollTop;
    const progress = Math.min(1, Math.max(0, y / position(1)));
    main.style.setProperty("--open", progress);
    main.classList.toggle("opened", progress > .55);
    const travel = y / Math.max(1, main.scrollHeight - main.clientHeight);
    abacus.style.setProperty("--read", Math.max(0, Math.min(1, travel)));
    clearTimeout(settled);
    settled = setTimeout(settle, 115);
  }

  for (const tab of research.querySelectorAll(".work-figure a")) {
    tab.append(Object.assign(document.createElement("span"), {textContent:tab.dataset.label}));
  }
  footer.hidden = toggle.hidden = search.parentElement.hidden = false;
  document.body.classList.add("reader");
  history.scrollRestoration = "manual";
  filter();
  go(locationTarget(), true);
  scroll();
  main.addEventListener("scroll", scroll, {passive:true});
  window.addEventListener("wheel", wheel, {passive:false});
  // Fragment navigation can also scroll a nested column. Align its owner
  // after the browser has finished its own anchor placement.
  function followFragment() {
    requestAnimationFrame(() => go(locationTarget(), true));
  }
  window.addEventListener("hashchange", followFragment);
  if (location.hash) window.addEventListener("load", followFragment, {once: true});
  document.addEventListener("click", event => {
    if (event.button || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
    if (active === 0 && event.target.closest("#projects figure a")) {
      event.preventDefault();
      navigate("research");
      return;
    }
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains("skip-link") || event.defaultPrevented) return;
    event.preventDefault();
    navigate(link.hash.slice(1));
  });
  toggle.onclick = () => {
    if (search.value.trim()) {
      search.value = "";
      search.focus();
    } else expanded = !expanded;
    filter();
  };
  search.oninput = () => filter();
  earlier.onclick = () => turn(-1);
  later.onclick = () => turn(1);
  for (const list of [papers, resume]) {
    list.addEventListener("scroll", updatePager, {passive:true});
    new ResizeObserver(() => requestAnimationFrame(() => {
      if (list === papers) {
        const first = [...papers.querySelectorAll(".leaf")].find(leaf => leaf.getBoundingClientRect().right > papers.getBoundingClientRect().left + 1);
        paginate(first?.firstElementChild || null);
      } else layoutCV();
    })).observe(list);
  }
  document.fonts.ready.then(() => {
    paginate(locationTarget());
    layoutCV();
    if (location.hash) followFragment();
  });
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]")) return;
    if (event.key === "/" && event.target !== search) {
      event.preventDefault();
      if (active !== 2) navigate("publications");
      search.focus({preventScroll:true});
      return;
    }
    if (event.target === search && event.key === "Escape") search.blur();
    if (event.target.matches("input")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const direction = event.key === "ArrowRight" ? 1 : -1;
      if (!pages()) return;
      turn(direction);
      event.preventDefault();
      return;
    }
    const direction = {PageDown:1, PageUp:-1, ArrowDown:1, ArrowUp:-1}[event.key];
    if (direction) {
      const leaf = event.target.closest(".leaf");
      if (leaf && leaf.scrollHeight > leaf.clientHeight) return;
      if (direction > 0 && main.scrollTop + main.clientHeight + 2 < position(active) + views[active].offsetHeight) return;
      if (direction < 0 && main.scrollTop > position(active) + 2) return;
      event.preventDefault();
      navigate(ids[Math.min(views.length - 1, Math.max(0, active + direction))]);
    }
  });
}
