"use strict";

const one = (selector, scope = document) => scope.querySelector(selector);
const all = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const number = index => String(index + 1).padStart(2, "0");
const phone = "528124907249";
const whatsapp = message => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

const contactURL = whatsapp("¡Hola, ceramicA! Me gustaría hacer un pedido. ¿Qué piezas tienes disponibles?");
one("#contact").href = contactURL;
one(".whatsapp").href = contactURL;

function setupNavigation() {
  const header = one(".masthead");
  const toggle = one(".menu");
  const links = all("nav a");
  const sections = links.map(link => one(link.hash));
  const footer = one("#pedidos");
  const widget = one(".whatsapp");
  let previous = window.scrollY;
  let pending = false;

  function menu(open) {
    document.body.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    if (open) {
      header.classList.remove("away");
      links[0].focus({ preventScroll: true });
    }
  }

  toggle.addEventListener("click", () => menu(!document.body.classList.contains("menu-open")));
  all("a", header).forEach(link => link.addEventListener("click", () => menu(false)));
  document.addEventListener("keydown", event => {
    if (!document.body.classList.contains("menu-open")) return;
    if (event.key === "Escape") {
      menu(false);
      toggle.focus();
    }
    if (event.key === "Tab") {
      const first = links[0];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        toggle.focus();
      } else if (!event.shiftKey && document.activeElement === toggle) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  matchMedia("(max-width: 760px)").addEventListener("change", () => menu(false));

  function update() {
    const y = Math.max(window.scrollY, 0);
    const marker = innerHeight * .35;
    const tops = sections.map(section => section.getBoundingClientRect().top);
    const footerTop = footer.getBoundingClientRect().top;
    const lens = widget.getBoundingClientRect();
    const center = (lens.top + lens.bottom) / 2;
    const active = footerTop <= marker ? -1 : tops.findLastIndex(top => top <= marker);
    widget.classList.toggle("on-paper", center >= footerTop || (center >= tops[1] && center < tops[2]));
    links.forEach((link, index) => {
      if (index === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    header.classList.toggle("compact", y > 70);
    if (!document.body.classList.contains("menu-open") && (Math.abs(previous - y) >= 5 || y < 80)) {
      header.classList.toggle("away", y > 140 && y > previous);
      previous = y;
    }
    pending = false;
  }

  function schedule() {
    if (!pending) requestAnimationFrame(update);
    pending = true;
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

function photoStack(container) {
  const photos = all("img", container);
  let index = 0;
  let visible = photos[0];
  let transition;
  let waiting;
  return {
    get current() { return photos[index]; },
    get index() { return index; },
    get length() { return photos.length; },
    show(next) {
      const target = (next + photos.length) % photos.length;
      if (target === index) return;
      const forward = next > index;
      index = target;
      transition?.progress(1);
      waiting?.abort();
      const incoming = photos[index];
      if (visible === incoming) return;

      function finish() {
        visible.classList.remove("current");
        visible.setAttribute("aria-hidden", "true");
        incoming.removeAttribute("aria-hidden");
        incoming.classList.add("current");
        visible = incoming;
      }
      function start() {
        if (reducedMotion.matches || !window.gsap || !window.inkTransition) finish();
        else transition = inkTransition(incoming, forward, finish);
      }
      if (incoming.complete) start();
      else {
        waiting = new AbortController();
        incoming.addEventListener("load", start, { once: true, signal: waiting.signal });
        incoming.loading = "eager";
      }
    }
  };
}

function enableSwipe(surface, move) {
  let start;
  let swiped = false;
  surface.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    start = { x: event.clientX, y: event.clientY };
    swiped = false;
  });
  surface.addEventListener("pointercancel", () => { start = null; });
  surface.addEventListener("pointerup", event => {
    if (!event.isPrimary || !start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    swiped = true;
    move(dx < 0 ? 1 : -1);
  });
  surface.addEventListener("click", event => {
    if (swiped && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    swiped = false;
  }, true);
}

function setupCover() {
  const hero = one(".hero");
  const cover = photoStack(one(".hero-photos"));
  const buttons = all(".thumbnails button");
  const playback = one(".playback");
  let paused = reducedMotion.matches;
  let inView = true;
  let timer;

  function schedule() {
    clearTimeout(timer);
    playback.classList.toggle("paused", paused);
    playback.setAttribute("aria-label", paused ? "Reproducir carrusel" : "Pausar carrusel");
    if (!paused && inView && !document.hidden) {
      timer = setTimeout(() => select(cover.index + 1), 8000);
    }
  }

  function select(index) {
    cover.show(index);
    hero.classList.toggle("shade", cover.index !== 0);
    one("#frame").textContent = number(cover.index);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === cover.index));
    schedule();
  }
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      select(index + (event.key === "ArrowLeft" ? -1 : 1));
      buttons[cover.index].focus({ preventScroll: true });
    });
  });
  enableSwipe(hero, step => select(cover.index + step));
  playback.addEventListener("click", () => {
    paused = !paused;
    schedule();
  });
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    schedule();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }).observe(hero);
  }
  schedule();
}

function setupStudio() {
  const stack = photoStack(one(".process-photos"));
  const buttons = all(".steps button");
  const panels = all(".explanation");
  function expand(panel, open) {
    if (!window.gsap || reducedMotion.matches) {
      panel.hidden = !open;
      return;
    }
    gsap.killTweensOf(panel);
    if (panel.hidden) gsap.set(panel, { height: 0 });
    panel.hidden = false;
    gsap.to(panel, {
      height: open ? "auto" : 0, duration: .48, ease: "power2.inOut",
      clearProps: "height", onComplete: () => { panel.hidden = !open; }
    });
  }
  function select(index) {
    if (index === stack.index) return;
    const previous = stack.index;
    buttons[previous].setAttribute("aria-expanded", "false");
    buttons[index].setAttribute("aria-expanded", "true");
    expand(panels[previous], false);
    expand(panels[index], true);
    stack.show(index);
  }

  const track = one(".process-track");
  let scroll;
  buttons.forEach((button, index) => button.addEventListener("click", () => {
    if (scroll) {
      // Un clic también mueve el recorrido al centro del paso elegido.
      const fraction = (index + .5) / buttons.length;
      window.scrollTo({ top: scroll.start + fraction * (scroll.end - scroll.start), behavior: "instant" });
    }
    select(index);
  }));

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference) and (min-height: 540px)", () => {
    track.classList.add("guided");
    const panel = one(".process", track);
    function sync(trigger) {
      select(Math.min(buttons.length - 1, Math.floor(trigger.progress * buttons.length)));
    }
    scroll = ScrollTrigger.create({
      trigger: track,
      start: "top top",
      end: () => "+=" + (track.offsetHeight - panel.offsetHeight),
      onUpdate: sync,
      onRefresh: sync
    });
    return () => {
      track.classList.remove("guided");
      scroll = null;
    };
  });
}

function setupGallery() {
  const photos = one(".piece-photos");
  const gallery = photoStack(photos);
  const viewer = one("#viewer");
  const full = one("img", viewer);
  one("#piece-total").textContent = number(gallery.length - 1);
  function update(step) {
    gallery.show(gallery.index + step);
    const image = gallery.current;
    const id = number(gallery.index);
    one("#piece-number").textContent = id;
    one("#inquiry").href = whatsapp(`¡Hola, ceramicA! Me interesa la foto ${id} de Piezas. ¿Me compartes el precio y la disponibilidad?`);
    photos.setAttribute("aria-label", "Ampliar foto " + id + ". " + image.alt);
    if (viewer.open) {
      full.toggleAttribute("data-square", image.hasAttribute("data-square"));
      full.src = image.src;
      full.alt = image.alt;
    }
  }
  all("[data-step]").forEach(button => button.addEventListener("click", () => update(Number(button.dataset.step))));
  enableSwipe(photos, update);
  enableSwipe(viewer, update);
  photos.addEventListener("click", () => {
    viewer.showModal();
    update(0);
  });
  viewer.addEventListener("click", () => viewer.close());
  for (const area of [one(".gallery"), viewer]) {
    area.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft") update(-1);
      if (event.key === "ArrowRight") update(1);
    });
  }
  update(0);
}

// Los canales rojo y verde desplazan la imagen de fondo en X e Y.
// El desplazamiento crece cerca del borde para simular una lente curva.
function setupLens() {
  if (!window.CSS?.supports("backdrop-filter", "url(#glass)")) return;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = 2 * (i % size + .5) / size - 1;
    const y = 2 * (Math.floor(i / size) + .5) / size - 1;
    const r = Math.min(Math.hypot(x, y), 1);
    const bend = 32 + 94 * r ** 5;
    pixels.data[i * 4] = 128 - bend * x;
    pixels.data[i * 4 + 1] = 128 - bend * y;
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  one("#lens").setAttribute("href", canvas.toDataURL());
  one(".whatsapp").style.setProperty("--lens-filter", "url(#glass) blur(1px)");
}

function setupMotion() {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    gsap.from(".intro > *", {
      y: 36, autoAlpha: 0, delay: .35, stagger: .08, duration: .85, ease: "power3.out",
      clearProps: "transform,opacity,visibility"
    });
    gsap.to(".hero-photos", {
      yPercent: 24, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    });
    gsap.from(".studio-intro span", {
      yPercent: 35, autoAlpha: 0, stagger: .13, duration: .85, ease: "power3.out",
      scrollTrigger: { trigger: ".studio-intro", start: "top 88%", once: true }
    });
    gsap.from(".studio-detail", {
      scale: .6, ease: "none",
      scrollTrigger: { trigger: ".studio-intro", start: "top bottom", end: "top 20%", scrub: true }
    });
    gsap.from(".piece-photos", {
      clipPath: "inset(12% 10% 12% 10%)", ease: "none",
      scrollTrigger: { trigger: ".gallery", start: "top bottom", end: "top 8%", scrub: true }
    });
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

setupNavigation();
setupCover();
setupStudio();
setupGallery();
setupLens();
setupMotion();
