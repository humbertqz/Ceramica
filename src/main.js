"use strict";

const one = (selector, scope = document) => scope.querySelector(selector);
const all = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const number = index => String(index + 1).padStart(2, "0");
const phone = "528124907249";
const whatsapp = message => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

const contactURL = whatsapp("¡Hola, cerámicA! Me gustaría hacer un pedido. ¿Qué piezas tienes disponibles?");
one("#contact").href = contactURL;
one(".whatsapp").href = contactURL;

function setupNavigation() {
  const header = one(".masthead");
  const toggle = one(".nav-toggle");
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
    widget.classList.toggle("on-paper", center >= tops[1] && center < tops[2]);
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
  const spotlight = window.Spotlight;
  if (!spotlight) return;

  const pieces = all("#piezas .piece");
  const photos = pieces.map(piece => ({ src: piece.href }));
  const controls = {
    close: "Cerrar fotografía",
    prev: "Foto anterior",
    next: "Foto siguiente",
    "zoom-in": "Acercar",
    "zoom-out": "Alejar"
  };

  pieces.forEach((piece, index) => {
    piece.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (one("#spotlight")) return;

      const background = [...document.body.children].filter(element => !element.inert);
      spotlight.show(photos, {
        control: "page,prev,next,zoom,close",
        autohide: false,
        infinite: true,
        title: false,
        onchange: slide => {
          const description = one("img", pieces[slide - 1]).alt;
          one("#spotlight").setAttribute("aria-label", `Foto ${slide} de ${photos.length}. ${description}`);
        },
        onclose: () => {
          one("#spotlight").inert = true;
          background.forEach(element => { element.inert = false; });
          // Spotlight retira el visor después de completar el cierre y restaurar el historial.
          setTimeout(() => piece.focus({ preventScroll: true }), 200);
        }
      }, index + 1);

      const viewer = one("#spotlight");
      // Spotlight reutiliza el visor que se desactivó durante el cierre.
      viewer.inert = false;
      viewer.setAttribute("role", "dialog");
      viewer.setAttribute("aria-modal", "true");
      background.forEach(element => { element.inert = true; });

      Object.entries(controls).forEach(([name, label]) => {
        const control = one(`.spl-${name}`, viewer);
        control.setAttribute("role", "button");
        control.setAttribute("aria-label", label);
        control.tabIndex = 0;
        control.onkeydown = keyEvent => {
          if (keyEvent.key !== "Enter" && keyEvent.key !== " ") return;
          keyEvent.preventDefault();
          control.click();
        };
      });
      one(".spl-close", viewer).focus();
    });
  });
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

function setupOrdersPond() {
  const section = one("#pedidos");
  const canvas = one(".orders-pond", section);
  if (!window.AsciiKoi || !canvas.getContext("2d")) return;

  const pond = AsciiKoi.createPond({
    canvas,
    dpr: () => Math.min(devicePixelRatio, 2),
    palette: () => ({
      dark: true, water: "#000000", ink: "#ebe6dc", accent: "#e8784f",
      koiLight: "#ebe6dc", koiDark: "#282829"
    })
  });
  let visible = false;
  let frame;
  let last = 0;
  let time = 0;
  let playUntil = 0;
  let press;

  function draw(now) {
    if (!last || now - last >= 32) {
      if (last) time += Math.min((now - last) / 1000, 0.05);
      pond.seek(time);
      last = now;
    }
    if (!reducedMotion.matches || time < playUntil) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden && (!reducedMotion.matches || time < playUntil)) {
      frame = requestAnimationFrame(draw);
    }
  }

  function interact(event, action) {
    const bounds = canvas.getBoundingClientRect();
    if (pond[action](event.clientX - bounds.left, event.clientY - bounds.top) && reducedMotion.matches) {
      playUntil = time + 5;
      sync();
    }
  }

  section.addEventListener("pointerdown", event => {
    press = undefined;
    if (!event.isPrimary || event.button !== 0 || event.target.closest("a, button")) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
  });
  section.addEventListener("pointercancel", () => { press = undefined; });
  section.addEventListener("pointerup", event => {
    const start = press;
    press = undefined;
    if (start?.id !== event.pointerId || event.target.closest("a, button")) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
    const hold = event.pointerType === "touch" && event.timeStamp - start.at >= 500;
    interact(event, hold ? "feed" : "paw");
  });
  section.addEventListener("contextmenu", event => {
    if (event.target.closest("a, button")) return;
    event.preventDefault();
    if (event.pointerType !== "touch") interact(event, "feed");
  });

  new ResizeObserver(([{ contentRect }]) => {
    const { width, height } = contentRect;
    if (!width || !height) return;
    pond.size(Math.round(width), Math.round(height));
    pond.seek(time);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  reducedMotion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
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
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

setupNavigation();
setupCover();
setupStudio();
setupGallery();
setupLens();
setupOrdersPond();
setupMotion();
