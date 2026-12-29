// Pointer-based moving of images and videos: the picture follows the cursor.
import { gapAt, zoneAt, contentRect } from "./imageUpload";
import styles from "./editor-extras.module.css";

function scrollParent(el) {
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

export function startMove(event, editor, getPos) {
  if (event.button !== 0) return;
  event.preventDefault();
  const pos = getPos();
  if (typeof pos !== "number") return;
  editor.commands.setNodeSelection(pos);

  const { view } = editor;
  const box = event.currentTarget;
  const picture = box.querySelector("img");
  const scroller = scrollParent(view.dom);
  const start = { x: event.clientX, y: event.clientY };
  let point = start;
  let ghost = null;
  let line = null;
  let target = null;
  let frame = 0;

  const draw = () => {
    ghost.style.transform = `translate(${point.x + 12}px, ${point.y + 12}px)`;
    const area = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const top = Math.max(area.top, 0);
    const bottom = Math.min(area.bottom, window.innerHeight);
    // scroll by itself near the top or bottom edge
    const speed = point.y < top + 70 ? point.y - top - 70 : point.y > bottom - 70 ? point.y - bottom + 70 : 0;
    if (speed) (scroller || window).scrollBy(0, Math.max(-18, Math.min(18, speed / 4)));

    const dom = view.dom.getBoundingClientRect();
    const inside = point.x >= dom.left && point.x <= dom.right;
    line.style.display = inside ? "" : "none";
    target = null;
    if (inside) {
      const gap = gapAt(view, point.x, point.y);
      const zone = zoneAt(view, point.x);
      target = { gap, zone };
      const next = gap < view.state.doc.content.size ? view.nodeDOM(gap) : null;
      const y = next?.getBoundingClientRect
        ? next.getBoundingClientRect().top - 4
        : view.dom.lastElementChild.getBoundingClientRect().bottom + 4;
      const { left, width } = contentRect(view);
      const w = zone === "center" ? width : width * 0.45;
      line.dataset.label = zone === "center" ? "Centre" : zone === "float-left" ? "Left, text wraps" : "Right, text wraps";
      Object.assign(line.style, {
        top: `${y}px`,
        left: `${zone === "float-right" ? left + width - w : left}px`,
        width: `${w}px`,
      });
    }
    frame = requestAnimationFrame(draw);
  };

  const move = (e) => {
    point = { x: e.clientX, y: e.clientY };
    if (ghost || Math.hypot(point.x - start.x, point.y - start.y) < 5) return;
    ghost = document.createElement("div");
    ghost.className = styles.ghost;
    if (picture) ghost.appendChild(picture.cloneNode()).removeAttribute("style");
    else ghost.textContent = "Moving video";
    line = document.createElement("div");
    line.className = styles.dropLine;
    document.body.append(ghost, line);
    document.body.style.cursor = "grabbing";
    document.body.dataset.mediaBusy = "1";
    box.style.opacity = "0.35";
    frame = requestAnimationFrame(draw);
  };

  const end = (drop) => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", onKey, true);
    ghost?.remove();
    line?.remove();
    document.body.style.cursor = "";
    delete document.body.dataset.mediaBusy;
    box.style.opacity = "";
    if (!drop || !ghost || !target || editor.isDestroyed) return;

    const from = getPos();
    const node = view.state.doc.nodeAt(from);
    if (!node) return;
    const wraps = target.zone !== "center";
    const attrs = { ...node.attrs, align: target.zone };
    // a wrapped picture must be narrow enough for text to sit beside it
    const key = node.type.name === "image" ? "width" : "boxWidth";
    if (wraps && (parseInt(attrs[key], 10) || 100) > 50) attrs[key] = "45%";
    const tr = view.state.tr.delete(from, from + node.nodeSize);
    const at = tr.mapping.map(target.gap);
    tr.insert(at, node.type.create(attrs, null, node.marks));
    view.dispatch(tr);
    editor.commands.setNodeSelection(at);
  };
  const up = () => end(true);
  const cancel = () => end(false);
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    end(false);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", onKey, true);
}