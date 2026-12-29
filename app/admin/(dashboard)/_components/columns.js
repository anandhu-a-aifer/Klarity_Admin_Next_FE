// Text | picture | text layout.
import { Node, mergeAttributes } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-column]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-column": "" }), 0],
});

export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column column column",
  defining: true,
  addAttributes() {
    return {
      mid: {
        default: "40",
        parseHTML: (el) => el.getAttribute("data-columns") || "40",
        renderHTML: (a) => ({ "data-columns": a.mid }),
      },
    };
  },
  parseHTML: () => [{ tag: "div[data-columns]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes, 0],
});

// The columns block around the selection, if any
export function findColumns(state) {
  const { $from } = state.selection;
  for (let d = $from.depth; d >= 0; d--) {
    if ($from.node(d).type.name === "columns") return { node: $from.node(d), pos: $from.before(d) };
  }
  return null;
}

export function textBothSides(editor) {
  const { state, view } = editor;
  const { node, from, to, $from } = state.selection;
  if (!node || $from.depth !== 0) return;
  const { columns, column, paragraph } = state.schema.nodes;
  const picture = node.type.create({ ...node.attrs, align: "center", width: "100%" });
  const side = () => column.create(null, paragraph.create());
  const tr = state.tr.replaceWith(from, to, columns.create(null, [side(), column.create(null, picture), side()]));
  // cursor in the left column, ready to type
  tr.setSelection(TextSelection.create(tr.doc, from + 3));
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

export function setMiddle(editor, mid) {
  const found = findColumns(editor.state);
  if (!found) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(found.pos, undefined, { mid }));
}

// Back to one column, keeping everything that was written
export function singleColumn(editor) {
  const found = findColumns(editor.state);
  if (!found) return;
  const blocks = [];
  found.node.forEach((col) =>
    col.forEach((block) => {
      if (block.type.name !== "paragraph" || block.content.size) blocks.push(block);
    })
  );
  editor.view.dispatch(editor.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, blocks));
}