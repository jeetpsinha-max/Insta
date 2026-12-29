/**
 * Small motion helpers. Every one is safe to call with reduced motion on:
 * the end state is reached at once and nothing moves.
 * Only transform, opacity, filter and clip-path animate, so phones stay smooth.
 */
export const calm = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export const OUT = "cubic-bezier(.16,1,.3,1)";

/** Error shake: a short no, for a refused entry. */
export function shake(el: HTMLElement): void {
  if (calm()) return;
  el.animate([0, -6, 5, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: "ease-out" });
}

/** Menu morph: the list grows out of the button that opened it. */
export function morph(menu: HTMLElement, from: HTMLElement): void {
  if (calm()) return;
  const m = menu.getBoundingClientRect(), b = from.getBoundingClientRect();
  if (!m.width || !m.height) return;
  const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n)), r = getComputedStyle(menu).borderRadius || "0px";
  const inset = [clamp(b.top - m.top, m.height), clamp(m.right - b.right, m.width), clamp(m.bottom - b.bottom, m.height), clamp(b.left - m.left, m.width)];
  if (inset[0] + inset[2] >= m.height) { if (b.top < m.top) inset[2] = m.height; else inset[0] = m.height; inset[b.top < m.top ? 0 : 2] = 0; }
  menu.animate([{ clipPath: `inset(${inset.map((n) => n + "px").join(" ")} round ${r})`, opacity: 0.4 }, { clipPath: `inset(0px 0px 0px 0px round ${r})`, opacity: 1 }], { duration: 200, easing: OUT });
}

/** Grain dissolve: a cover breaks into grains and uncovers what is under it. The parent must be positioned. */
export function grain(host: HTMLElement, color: string, ms = 600): void {
  if (calm()) return;
  const r = host.getBoundingClientRect(); if (!r.width) return;
  const cv = document.createElement("canvas"), w = Math.min(180, Math.ceil(r.width / 3)), h = Math.ceil((w * r.height) / r.width);
  cv.width = w; cv.height = h; cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;border-radius:inherit";
  const c = cv.getContext("2d"); if (!c) return;
  c.fillStyle = color; c.fillRect(0, 0, w, h); host.append(cv);
  const img = c.getImageData(0, 0, w, h), gone = new Float32Array(w * h).map((_, i) => Math.random() * 0.55 + (Math.floor(i / w) / h) * 0.45);
  let start = 0;
  const step = (now: number) => {
    start ||= now; const p = (now - start) / ms;
    for (let i = 0; i < gone.length; i++) if (gone[i] < p) img.data[i * 4 + 3] = 0;
    c.putImageData(img, 0, 0);
    if (p < 1 && cv.isConnected) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
