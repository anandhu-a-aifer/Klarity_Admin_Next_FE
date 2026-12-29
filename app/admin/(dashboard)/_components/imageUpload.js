// Smooth image uploads and an accurate drop guide for RichTextEditor.
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import styles from "./editor-extras.module.css";

const key = new PluginKey("uploadPlaceholders");
const MEDIA = ["image", "youtube", "audio"];
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
let nextId = 1;

// The gap between two top-level blocks closest to the pointer
export function gapAt(view, x, y) {
  const coords = view.posAtCoords({ left: x, top: y });
  if (!coords) return view.state.doc.content.size;
  const $p = view.state.doc.resolve(coords.pos);
  if ($p.depth === 0) return $p.pos;
  const start = $p.before(1);
  const r = view.nodeDOM(start)?.getBoundingClientRect?.();
  return r && y < r.top + r.height / 2 ? start : $p.after(1);
}

export function contentRect(view) {
  const r = view.dom.getBoundingClientRect();
  const cs = getComputedStyle(view.dom);
  const left = r.left + (parseFloat(cs.paddingLeft) || 0);
  return { left, width: r.right - (parseFloat(cs.paddingRight) || 0) - left };
}

export function zoneAt(view, x) {
  const { left, width } = contentRect(view);
  const f = (x - left) / width;
  return f < 0.3 ? "float-left" : f > 0.7 ? "float-right" : "center";
}

// Where a button or paste upload goes: at the block holding the cursor
function cursorGap(state) {
  const { $to, to } = state.selection;
  if ($to.depth === 0) return to;
  const emptyLine = $to.depth === 1 && $to.parent.type.name === "paragraph" && !$to.parent.content.size;
  return emptyLine ? $to.before(1) : $to.after(1);
}

function placeholder(previewUrl) {
  const el = document.createElement("div");
  el.className = styles.uploading;
  el.contentEditable = "false";
  const img = document.createElement("img");
  img.src = previewUrl;
  img.alt = "";
  const tag = document.createElement("span");
  tag.textContent = "Uploading…";
  el.append(img, tag);
  return el;
}

/**
 * Shows a preview at the target spot straight away, then swaps in the real image.
 * drop = { x, y } when the files were dropped with the mouse.
 */
export async function insertImages(editor, files, { upload, onError, onStatus, drop } = {}) {
  if (!editor) return;
  const good = files.filter((f) => TYPES.includes(f.type));
  if (good.length < files.length) onError?.("Only PNG, JPG, WEBP and GIF images can be added.");
  if (!good.length) return;

  const { view } = editor;
  const pos = drop ? gapAt(view, drop.x, drop.y) : cursorGap(view.state);
  const align = drop ? zoneAt(view, drop.x) : "center";
  const width = align === "center" ? "60%" : "45%";

  const jobs = good.map((file) => ({ file, id: nextId++, url: URL.createObjectURL(file) }));
  view.dispatch(
    view.state.tr.setMeta(key, { add: jobs.map((j) => ({ id: j.id, pos, el: placeholder(j.url) })) })
  );

  // One at a time, so the pictures keep the order they were chosen in
  for (const [i, job] of jobs.entries()) {
    onStatus?.(`Uploading image ${i + 1} of ${jobs.length}…`);
    let src = "";
    try {
      src = await upload(job.file);
      const pre = new window.Image();
      pre.src = src;
      await pre.decode?.().catch(() => {});
    } catch (err) {
      onError?.(err?.data?.detail || `Could not upload ${job.file.name}.`);
    }
    if (!editor.isDestroyed) {
      const found = key.getState(view.state).find(undefined, undefined, (s) => s.id === job.id)[0];
      const tr = view.state.tr.setMeta(key, { remove: job.id });
      if (found && src) {
        const node = view.state.schema.nodes.image.create({ src, alt: "", width, align });
        tr.insert(found.from, node);
        // always leave a line to type on after a picture at the very end
        const end = found.from + node.nodeSize;
        if (end >= tr.doc.content.size) tr.insert(tr.doc.content.size, view.state.schema.nodes.paragraph.create());
      }
      view.dispatch(tr);
    }
    URL.revokeObjectURL(job.url);
  }
  onStatus?.("");
}

// A line that shows exactly where a dragged picture will land, and on which side
function dropGuide() {
  let line = null;
  const hide = () => {
    line?.remove();
    line = null;
  };
  const show = (view, event) => {
    const moving = view.dragging?.slice?.content?.firstChild;
    const isMedia = moving && MEDIA.includes(moving.type.name);
    const isFile = !view.dragging && event.dataTransfer?.types?.includes("Files");
    if (!isMedia && !isFile) return hide();

    const pos = gapAt(view, event.clientX, event.clientY);
    const after = pos < view.state.doc.content.size ? view.nodeDOM(pos) : null;
    const y = after?.getBoundingClientRect
      ? after.getBoundingClientRect().top - 4
      : view.dom.lastElementChild.getBoundingClientRect().bottom + 4;

    const zone = zoneAt(view, event.clientX);
    const { left, width } = contentRect(view);
    const w = zone === "center" ? width : width * 0.45;
    if (!line) {
      line = document.createElement("div");
      line.className = styles.dropLine;
      // inside the dialog-free body so full screen mode shows it too
      document.body.appendChild(line);
    }
    line.dataset.label = zone === "center" ? "Centre" : zone === "float-left" ? "Left, text wraps" : "Right, text wraps";
    Object.assign(line.style, {
      top: `${y}px`,
      left: `${zone === "float-right" ? left + width - w : left}px`,
      width: `${w}px`,
    });
  };

  return new Plugin({
    view() {
      window.addEventListener("dragend", hide);
      window.addEventListener("drop", hide, true);
      return {
        destroy() {
          hide();
          window.removeEventListener("dragend", hide);
          window.removeEventListener("drop", hide, true);
        },
      };
    },
    props: {
      handleDOMEvents: {
        dragover(view, event) {
          show(view, event);
          return false;
        },
        dragleave(view, event) {
          if (!view.dom.contains(event.relatedTarget)) hide();
          return false;
        },
      },
    },
  });
}

export const UploadGuide = Extension.create({
  name: "uploadGuide",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            let next = set.map(tr.mapping, tr.doc);
            const meta = tr.getMeta(key);
            if (meta?.add) {
              next = next.add(
                tr.doc,
                meta.add.map((a) => Decoration.widget(a.pos, a.el, { id: a.id, side: a.id }))
              );
            }
            if (meta?.remove) next = next.remove(next.find(undefined, undefined, (s) => s.id === meta.remove));
            return next;
          },
        },
        props: {
          decorations(state) {
            return key.getState(state);
          },
        },
      }),
      dropGuide(),
    ];
  },
});