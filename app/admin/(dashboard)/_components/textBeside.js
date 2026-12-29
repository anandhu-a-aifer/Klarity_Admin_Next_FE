// Click in the empty space next to a picture or video to start typing there.
import { Extension } from "@tiptap/core";
import { Plugin, TextSelection } from "@tiptap/pm/state";

const SIDE_BY_SIDE = ["image", "youtube"];

function onMouseDown(view, event) {
  if (event.button !== 0 || !view.editable) return;

  let hit = null;
  view.state.doc.forEach((node, pos) => {
    if (hit || !SIDE_BY_SIDE.includes(node.type.name)) return;
    const el = view.nodeDOM(pos)?.querySelector?.("[data-align]");
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (event.clientY < r.top || event.clientY > r.bottom) return;
    if (event.clientX >= r.left - 8 && event.clientX <= r.right + 8) return; // on the picture or its handles
    hit = { node, pos, right: event.clientX > r.right };
  });
  if (!hit) return;

  const { node, pos } = hit;
  const after = pos + node.nodeSize;
  const next = view.state.doc.nodeAt(after);
  const align = node.attrs.align || "center";
  const floating = align.startsWith("float-");
  // text is already flowing there: let the click land in it normally
  if (floating && next?.isTextblock && next.content.size) return;

  event.preventDefault();
  event.stopPropagation();

  const tr = view.state.tr;
  if (!floating) {
    const key = node.type.name === "image" ? "width" : "boxWidth";
    const pct = Math.min(parseInt(node.attrs[key], 10) || 100, 50);
    tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      align: hit.right ? "float-left" : "float-right",
      [key]: `${pct}%`,
    });
  }
  if (!(next?.type.name === "paragraph" && !next.content.size)) {
    tr.insert(after, view.state.schema.nodes.paragraph.create());
  }
  tr.setSelection(TextSelection.create(tr.doc, after + 1));
  view.dispatch(tr);
  view.focus();
}

export const TextBeside = Extension.create({
  name: "textBeside",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view(view) {
          // capture phase: the picture's wrapper would otherwise swallow the click
          const handler = (e) => onMouseDown(view, e);
          view.dom.addEventListener("mousedown", handler, true);
          return { destroy: () => view.dom.removeEventListener("mousedown", handler, true) };
        },
      }),
    ];
  },
});