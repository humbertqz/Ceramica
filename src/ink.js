"use strict";

// El campo de ruido se comparte entre las fotos. Sólo se recalcula la
// franja donde se encuentran las dos imágenes durante la transición.
window.inkTransition = (() => {
  const size = 768;
  const field = new Float32Array(size * size);
  const random = Float32Array.from({ length: 256 * 256 }, () => Math.random() - .5);
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const a = (j & 255) << 8, b = ((j + 1) & 255) << 8;
    const left = i & 255, right = (i + 1) & 255;
    const t = smooth(x - i);
    return mix(mix(random[a + left], random[a + right], t),
               mix(random[b + left], random[b + right], t), smooth(y - j));
  }

  let ready = false;
  function prepare() {
    if (ready) return;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x + 80 * noise(x / 86, y / 95) + 16 * noise(x / 21, y / 32);
        const v = y + 72 * noise(x / 75, y / 82 + 71) + 10 * noise(x / 15, y / 27);
        const wash = noise(u / 92, v / 78) + .45 * noise(u / 38, v / 40);
        const grain = .17 * noise(u / 10, v / 12) + .08 * noise(x / 3, y / 4);
        const runs = Math.max(0, noise(x / 12, y / 90)) ** 2;
        field[y * size + x] = .48 * Math.tanh(2.2 * (wash + grain + runs));
      }
    }
    ready = true;
  }
  if (window.requestIdleCallback) window.requestIdleCallback(prepare);

  function play(photo, forward, complete) {
    const box = photo.parentElement;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const band = document.createElement("canvas");
    const mask = band.getContext("2d");
    const rim = document.createElement("canvas");
    const edge = rim.getContext("2d");
    if (!ctx || !mask || !edge || !photo.naturalWidth || !box.clientWidth) {
      complete();
      return;
    }
    prepare();
    const ratio = Math.min(devicePixelRatio, 1920 / Math.max(box.clientWidth, box.clientHeight));
    const w = canvas.width = Math.round(box.clientWidth * ratio);
    const h = canvas.height = Math.round(box.clientHeight * ratio);
    const style = getComputedStyle(photo);
    const [px, py] = style.objectPosition.split(" ").map(value => parseFloat(value) / 100);
    const fit = style.objectFit === "contain" ? Math.min : Math.max;
    const scale = fit(w / photo.naturalWidth, h / photo.naturalHeight);
    const iw = photo.naturalWidth * scale, ih = photo.naturalHeight * scale;
    const columns = band.width = rim.width = Math.min(size, Math.round(w / h * size));
    const rows = band.height = rim.height = 208;
    const alpha = mask.createImageData(columns, rows);
    const shadow = edge.createImageData(columns, rows);
    const depth = Math.ceil(h * .33);
    const origin = Math.floor(Math.random() * (size - rows - 330));
    canvas.className = "ink";
    canvas.setAttribute("aria-hidden", "true");
    box.append(canvas);

    function paint(t) {
      const y = Math.round(h - (h + depth) * t);
      // El borde se deforma a medida que sube y deja un depósito oscuro.
      const cursor = origin + t * 328;
      const offset = Math.floor(cursor) * size;
      const blend = cursor % 1;
      for (let j = 0; j < rows; j++) {
        const line = offset + j * size;
        for (let i = 0; i < columns; i++) {
          const k = line + i;
          const d = j - rows * (.5 + mix(field[k], field[k + size], blend));
          const a = 4 * (j * columns + i) + 3;
          alpha.data[a] = 128 + d * 43;
          shadow.data[a] = 100 - Math.abs(d + 1) * 14;
        }
      }
      mask.putImageData(alpha, 0, 0);
      edge.putImageData(shadow, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      if (!forward) {
        ctx.translate(0, h);
        ctx.scale(1, -1);
      }
      ctx.drawImage(band, 0, y, w, depth);
      ctx.fillRect(0, y + depth, w, h);
      ctx.restore();
      ctx.globalCompositeOperation = "source-atop";
      ctx.drawImage(photo, (w - iw) * px, (h - ih) * py, iw, ih);
      ctx.globalCompositeOperation = "source-over";
      ctx.save();
      if (!forward) {
        ctx.translate(0, h);
        ctx.scale(1, -1);
      }
      ctx.drawImage(rim, 0, y, w, depth);
      ctx.restore();
    }

    const state = { progress: 0 };
    return gsap.to(state, {
      progress: 1, duration: box.classList.contains("hero-photos") ? 1.65 : .92,
      ease: "power1.inOut",
      onUpdate: () => paint(state.progress),
      onComplete: () => {
        canvas.remove();
        complete();
      }
    });
  }
  return play;
})();
