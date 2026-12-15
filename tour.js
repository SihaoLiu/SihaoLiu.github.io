// Native SVG playback runs independently of the scrubber. Only jumps and chapter
// boundaries set the animation clock.
export function createTour(reduced, shelf) {
  const chapters = [...document.querySelectorAll("#projects article")];
  const seconds = 6;
  let playlist = chapters;
  const restSeconds = 2;
  const player = document.querySelector("#tour");
  const stage = player.querySelector(".stage");
  const title = player.querySelector("h2");
  const caption = player.querySelector(".caption");
  const slider = player.querySelector("input");
  const controls = player.querySelector(".playback");
  const play = controls.querySelector(".play");
  const previous = controls.querySelector(".previous");
  const next = controls.querySelector(".next");
  const counter = controls.querySelector(".elapsed");
  const overview = document.querySelector("#overview");
  const projects = document.querySelector("#projects");
  projects.style.setProperty("--cycle", seconds + "s");
  const toggle = document.querySelector(".motion-toggle");
  let enabled = !reduced.matches;
  let visible = false;
  let timer;

  function stills() {
    clearTimeout(timer);
    projects.querySelectorAll(".scene").forEach(svg => svg.remove());
  }

  // Mount all five drawings together so they share the same first paint. The
  // single-chapter player and index never mount duplicate SVG identifiers.
  function unfold() {
    for (const project of chapters) {
      const svg = project.querySelector(".sequence").content.firstElementChild.cloneNode(true);
      svg.classList.add("scene");
      svg.setAttribute("aria-hidden", "true");
      project.querySelector(".play-figure").append(svg);
    }
    timer = setTimeout(() => {
      stills();
      timer = setTimeout(unfold, restSeconds * 1000);
    }, seconds * 1000);
  }

  function sync() {
    stills();
    if (visible && enabled && !document.hidden && !document.querySelector("dialog[open]")) unfold();
    toggle.textContent = enabled ? "Pause" : "Animate";
    toggle.setAttribute("aria-label", enabled ? "Pause research animations" : "Animate research figures");
  }

  toggle.onclick = () => {
    enabled = !enabled;
    sync();
  };
  const observer = new MutationObserver(sync);
  document.querySelectorAll("dialog").forEach(dialog => {
    observer.observe(dialog, {attributes: true, attributeFilter: ["open"]});
  });

  let chapter;
  let frame;
  let time;

  function stamp(t) {
    return "0:" + String(Math.floor(t)).padStart(2, "0");
  }

  function duration() {
    return playlist.length * seconds;
  }

  function display(t) {
    time = t;
    slider.value = t;
    slider.style.setProperty("--progress", (100 * t / duration()) + "%");
    const label = stamp(t) + " / " + stamp(duration());
    if (counter.textContent !== label) counter.textContent = label;
  }

  function seek(t) {
    const index = Math.min(Math.floor(t / seconds), playlist.length - 1);
    if (index !== chapter) {
      chapter = index;
      const project = playlist[index];
      const drawing = project.querySelector(".sequence").content.cloneNode(true);
      stage.replaceChildren(drawing);
      title.textContent = project.querySelector("h3").textContent;
      caption.textContent = project.querySelector("p").textContent;
      previous.disabled = index === 0;
      next.disabled = index === playlist.length - 1;
    }
    const svg = stage.firstElementChild;
    if (!frame) svg.pauseAnimations();
    svg.setCurrentTime(t - index * seconds);
    display(t);
  }

  function advance() {
    const local = stage.firstElementChild.getCurrentTime();
    const t = chapter * seconds + local;
    if (t >= duration()) {
      display(duration());
      run(false);
      return;
    }
    if (local >= seconds) seek(t);
    else display(t);
    frame = requestAnimationFrame(advance);
  }

  function run(playing) {
    cancelAnimationFrame(frame);
    frame = 0;
    if (playing) {
      if (time === duration()) seek(0);
      stage.firstElementChild.unpauseAnimations();
      frame = requestAnimationFrame(advance);
    } else {
      stage.firstElementChild?.pauseAnimations();
    }
    play.textContent = playing ? "Pause" : time === duration() ? "Replay" : "Play";
  }

  function select(index, playing) {
    if (index < 0 || index >= playlist.length) return;
    seek(index * seconds + (playing ? 0 : seconds - .01));
    run(playing);
  }

  function open(items, trigger) {
    const source = trigger?.getBoundingClientRect();
    stills();
    playlist = items;
    slider.max = duration();
    previous.hidden = next.hidden = items.length === 1;
    player.showModal();
    select(0, true);

    if (!source || reduced.matches) return;
    const box = player.getBoundingClientRect();
    const x = source.left + source.width / 2 - box.left - box.width / 2;
    const y = source.top + source.height / 2 - box.top - box.height / 2;
    const scale = Math.min(source.width / box.width, source.height / box.height);
    player.animate([
      {transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: .3},
      {transform: "none", opacity: 1}
    ], {duration: 300, easing: "cubic-bezier(.2,.8,.23,1)"});
  }

  // Keep the original image links as a no-script fallback. The enhanced
  // controls on the shelf and in the catalogue open the very same chapter.
  for (const project of chapters) {
    const link = project.querySelector(".work-figure a");
    function trigger() {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "play-figure";
      button.dataset.title = link.dataset.title;
      button.setAttribute("aria-label", "Play " + link.dataset.title + " animation");
      button.setAttribute("aria-haspopup", "dialog");
      button.onclick = () => open([project], button);
      return button;
    }
    if (project.classList.contains("selected")) {
      const teaser = trigger();
      teaser.append(link.querySelector(".plate").cloneNode(true), link.dataset.label);
      shelf.append(teaser);
    }
    const button = trigger();
    button.append(...link.childNodes);
    link.replaceWith(button);
  }
  previous.onclick = () => select(chapter - 1, !!frame);
  next.onclick = () => select(chapter + 1, !!frame);
  play.onclick = () => run(!frame);
  slider.oninput = () => { seek(Number(slider.value)); run(false); };
  overview.querySelector("span").textContent = duration() + "s";
  overview.parentElement.hidden = false;
  overview.onclick = () => open(chapters);
  player.querySelector(".close").onclick = () => player.close();
  player.onclose = () => {
    run(false);
    stage.replaceChildren();
    chapter = undefined;
  };
  player.onclick = event => {
    if (event.target === player) player.close();
  };
  player.onkeydown = event => {
    if (event.target === slider) return;
    if (event.key === "ArrowLeft") select(chapter - 1, !!frame);
    if (event.key === "ArrowRight") select(chapter + 1, !!frame);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) run(false);
    sync();
  });
  reduced.addEventListener("change", () => {
    enabled = !reduced.matches;
    run(false);
    sync();
  });

  return isVisible => {
    if (visible === isVisible) return;
    visible = isVisible;
    sync();
  };
}
