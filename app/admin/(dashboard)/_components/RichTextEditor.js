"use client";

import { useEffect, useRef, useState } from "react";
import { Extension } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import {
  useEditor,
  useEditorState,
  EditorContent,
  BubbleMenu,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import Youtube from "@tiptap/extension-youtube";
import {
  Undo2, Redo2, Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Subscript as SubIcon, Superscript as SupIcon, Code, Braces, List, ListOrdered,
  ListChecks, IndentIncrease, IndentDecrease, AlignLeft, AlignCenter, AlignRight,
  AlignJustify, Quote, Minus, Link as LinkIcon, Image as ImageIcon, ImagePlus, Video,
  Table as TableIcon, Smile, RemoveFormatting, Maximize2, Minimize2, Trash2, ArrowUp,
  ArrowDown, Highlighter, Merge, Split, Plus, X, PanelLeft, PanelRight, Move,
} from "lucide-react";
import { uploadInlineImage } from "../../../../lib/contentApi";
import styles from "./blog-editor.module.css";

const cx = (...a) => a.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */
const TEXT_COLORS = [
  "#000000", "#4b5563", "#9ca3af", "#b71c1c", "#e53935", "#f57c00",
  "#f9a825", "#388e3c", "#00897b", "#1e88e5", "#0b3d91", "#6a1b9a", "#d81b60",
];
const HIGHLIGHTS = ["#fff59d", "#ffe0b2", "#ffccbc", "#f8bbd0", "#e1bee7", "#b3e5fc", "#c8e6c9"];
const FONT_SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px", "40px", "48px"];
const LINE_HEIGHTS = ["1", "1.15", "1.5", "1.75", "2", "2.5"];
const FONTS = [
  { label: "Default font", value: "" },
  { label: "Sans-serif", value: "Arial, sans-serif" },
  { label: "Serif", value: "Georgia, serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Monospace", value: "monospace" },
];
const EMOJIS = [
  "😀", "😁", "😂", "😊", "😍", "🤩", "😎", "🤔", "👍", "👏", "🙌", "🙏",
  "💡", "🔥", "⭐", "✅", "❌", "⚠️", "📌", "📈", "📊", "🚀", "🎯", "💼",
  "🏆", "🎉", "❤️", "💬", "📅", "📎", "🔒", "🌍",
];

/* ------------------------------------------------------------------ */
/* custom extensions                                                   */
/* ------------------------------------------------------------------ */
const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => el.style.fontSize || null,
            renderHTML: (a) => (a.fontSize ? { style: `font-size: ${a.fontSize}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
      unsetFontSize: () => ({ chain }) => chain().setMark("textStyle", { fontSize: null }).run(),
    };
  },
});

const LineHeight = Extension.create({
  name: "lineHeight",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => el.style.lineHeight || null,
            renderHTML: (a) => (a.lineHeight ? { style: `line-height: ${a.lineHeight}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLineHeight:
        (value) =>
        ({ commands }) =>
          ["paragraph", "heading"]
            .map((t) => commands.updateAttributes(t, { lineHeight: value }))
            .some(Boolean),
    };
  },
});

/* ------------------------------------------------------------------ */
/* image node: click to select, drag to move, corner handles to resize */
/* ------------------------------------------------------------------ */
function ImageView({ node, updateAttributes, selected, editor, getPos }) {
  const { src, alt, width, align } = node.attrs;
  const boxRef = useRef(null);
  const [live, setLive] = useState(null);
  const base = parseInt(width, 10);
  const pct = live ?? (Number.isFinite(base) ? base : 100);

  const handles =
    align === "left" || align === "float-left"
      ? ["ne", "se"]
      : align === "right" || align === "float-right"
        ? ["nw", "sw"]
        : ["nw", "ne", "sw", "se"];

  const select = () => {
    const pos = getPos();
    if (typeof pos === "number") editor.chain().setNodeSelection(pos).run();
  };

  const startResize = (e, dir) => {
    e.preventDefault();
    e.stopPropagation();
    const box = boxRef.current;
    const pm = box.closest(".ProseMirror");
    const cs = getComputedStyle(pm);
    const inner = pm.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const startX = e.clientX;
    const startPx = box.getBoundingClientRect().width;
    const sign = dir.includes("w") ? -1 : 1;
    const factor = align === "center" ? 2 : 1; // a centred image grows on both sides
    let last = Math.round((startPx / inner) * 100);

    box.draggable = false; // stop the browser from starting a drag while resizing
    const move = (ev) => {
      const px = startPx + sign * factor * (ev.clientX - startX);
      last = Math.min(100, Math.max(10, Math.round((px / inner) * 100)));
      setLive(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      box.draggable = true;
      updateAttributes({ width: `${last}%` });
      setLive(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <NodeViewWrapper
      className={cx(styles.imgWrap, selected && styles.imgSelected)}
      data-align={align}
      style={{ width: `${pct}%` }}
    >
      <div
        className={styles.imgBox}
        ref={boxRef}
        contentEditable={false}
        draggable
        data-drag-handle
        onClick={select}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt || ""} draggable={false} />
        <span className={styles.grip} title="Drag to move this image">
          <Move size={14} />
        </span>
        {selected &&
          handles.map((d) => (
            <span
              key={d}
              className={cx(styles.handle, styles[`h${d}`])}
              onPointerDown={(e) => startResize(e, d)}
            />
          ))}
        {live !== null && <span className={styles.sizeTag}>{live}%</span>}
      </div>
    </NodeViewWrapper>
  );
}

const ResizableImage = Image.extend({
  draggable: true,
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.getAttribute("width"),
        renderHTML: (a) => (a.width ? { width: a.width } : {}),
      },
      align: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-align") || "center",
        renderHTML: (a) => ({ "data-align": a.align }),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

// Moves the selected image up or down by one block.
function moveImage(editor, dir) {
  const { state, view } = editor;
  const sel = state.selection;
  if (!(sel instanceof NodeSelection) || sel.node.type.name !== "image") return;
  const parent = sel.$from.parent;
  const index = sel.$from.index();
  const node = sel.node;
  const pos = sel.from;
  let tr = state.tr;
  let target;
  if (dir < 0) {
    if (index === 0) return;
    target = pos - parent.child(index - 1).nodeSize;
    tr = tr.delete(pos, pos + node.nodeSize).insert(target, node);
  } else {
    if (index >= parent.childCount - 1) return;
    tr = tr.delete(pos, pos + node.nodeSize);
    target = pos + parent.child(index + 1).nodeSize;
    tr = tr.insert(target, node);
  }
  tr = tr.setSelection(NodeSelection.create(tr.doc, target));
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

/* ------------------------------------------------------------------ */
/* small UI pieces                                                     */
/* ------------------------------------------------------------------ */
function IB({ icon: Icon, label, title, active, disabled, onClick, big, danger }) {
  return (
    <button
      type="button"
      title={title || label}
      disabled={disabled}
      // mouseDown + preventDefault keeps the text selection while clicking
      onMouseDown={(e) => {
        e.preventDefault();
        if (!disabled) onClick();
      }}
      className={cx(styles.ib, big && styles.ibBig, active && styles.ibOn, danger && styles.ibDanger)}
    >
      {Icon && <Icon size={big ? 20 : 17} strokeWidth={2} />}
      {label && <span className={styles.ibLabel}>{label}</span>}
    </button>
  );
}

function Group({ title, children }) {
  return (
    <div className={styles.group}>
      <div className={styles.groupBody}>{children}</div>
      <div className={styles.groupTitle}>{title}</div>
    </div>
  );
}

function SwatchRow({ colors, current, onPick, onReset, resetTitle }) {
  return (
    <div className={styles.swatchRow}>
      {colors.map((col) => (
        <button
          type="button"
          key={col}
          className={cx(styles.sw, current === col && styles.swOn)}
          style={{ background: col }}
          title={col}
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(col);
          }}
        />
      ))}
      <label className={styles.swCustom} title="Custom colour">
        <Plus size={12} />
        <input type="color" value={current || "#000000"} onChange={(e) => onPick(e.target.value)} />
      </label>
      <button
        type="button"
        className={styles.swReset}
        title={resetTitle}
        onMouseDown={(e) => {
          e.preventDefault();
          onReset();
        }}
      >
        <X size={12} />
      </button>
    </div>
  );
}

function DropMenu({ trigger, title, width, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className={styles.menuWrap} ref={ref}>
      <button
        type="button"
        title={title}
        className={cx(styles.ib, styles.ibBig, open && styles.ibOn)}
        onMouseDown={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className={styles.popover} style={width ? { width } : undefined}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function GridPicker({ onPick }) {
  const [hover, setHover] = useState({ r: 0, c: 0 });
  return (
    <div>
      <div className={styles.gridPick} onMouseLeave={() => setHover({ r: 0, c: 0 })}>
        {Array.from({ length: 48 }, (_, i) => {
          const r = Math.floor(i / 8) + 1;
          const c = (i % 8) + 1;
          return (
            <button
              type="button"
              key={i}
              className={cx(styles.gridCell, r <= hover.r && c <= hover.c && styles.gridCellOn)}
              onMouseEnter={() => setHover({ r, c })}
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(r, c);
              }}
            />
          );
        })}
      </div>
      <div className={styles.gridLabel}>
        {hover.r ? `${hover.r} rows × ${hover.c} columns` : "Pick a table size"}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* image controls shared by the ribbon tab and the floating bar        */
/* ------------------------------------------------------------------ */
function useImageState(editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const a = e.getAttributes("image");
      return { width: parseInt(a.width, 10) || 100, align: a.align || "center", alt: a.alt || "" };
    },
  });
}

/* ------------------------------------------------------------------ */
/* ribbon                                                              */
/* ------------------------------------------------------------------ */
function Ribbon({ editor, onPickImage, fullscreen, onToggleFullscreen }) {
  const [tab, setTab] = useState("home");

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ts = e.getAttributes("textStyle");
      const images = [];
      e.state.doc.descendants((n, pos) => {
        if (n.type.name === "image") images.push({ pos, src: n.attrs.src });
      });
      return {
        images,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        heading: [1, 2, 3, 4].find((l) => e.isActive("heading", { level: l })) || "p",
        fontFamily: ts.fontFamily || "",
        fontSize: ts.fontSize || "",
        color: ts.color || "",
        highlight: e.getAttributes("highlight").color || "",
        lineHeight: e.getAttributes("paragraph").lineHeight || e.getAttributes("heading").lineHeight || "",
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        sub: e.isActive("subscript"),
        sup: e.isActive("superscript"),
        code: e.isActive("code"),
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        task: e.isActive("taskList"),
        canLift: e.can().liftListItem("listItem") || e.can().liftListItem("taskItem"),
        canSink: e.can().sinkListItem("listItem") || e.can().sinkListItem("taskItem"),
        left: e.isActive({ textAlign: "left" }),
        center: e.isActive({ textAlign: "center" }),
        right: e.isActive({ textAlign: "right" }),
        justify: e.isActive({ textAlign: "justify" }),
        quote: e.isActive("blockquote"),
        codeBlock: e.isActive("codeBlock"),
        link: e.isActive("link"),
        inTable: e.isActive("table"),
        image: e.isActive("image"),
      };
    },
  });
  const img = useImageState(editor);

  // Table and Image tabs open by themselves when you click into a table or an image.
  useEffect(() => {
    if (s.image) setTab("image");
    else if (s.inTable) setTab("table");
    else setTab((t) => (t === "image" || t === "table" ? "home" : t));
  }, [s.image, s.inTable]);

  const c = () => editor.chain().focus();
  const setImg = (attrs) => c().updateAttributes("image", attrs).run();

  const setLink = () => {
    const prev = editor.getAttributes("link").href || "";
    const url = window.prompt("Link URL (leave empty to remove)", prev);
    if (url === null) return;
    if (url === "") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  const addVideo = () => {
    const url = window.prompt("Paste a YouTube link");
    if (url) c().setYoutubeVideo({ src: url, width: 640, height: 360 }).run();
  };
  const indent = (dir) => {
    const type = editor.isActive("taskItem") ? "taskItem" : "listItem";
    if (dir > 0) c().sinkListItem(type).run();
    else c().liftListItem(type).run();
  };

  const tabs = [
    { id: "home", label: "Home" },
    { id: "paragraph", label: "Paragraph" },
    { id: "insert", label: "Insert" },
    ...(s.inTable ? [{ id: "table", label: "Table", ctx: true }] : []),
    ...(s.image ? [{ id: "image", label: "Image", ctx: true }] : []),
  ];

  return (
    <div className={styles.ribbon}>
      <div className={styles.tabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={cx(styles.tab, tab === t.id && styles.tabOn, t.ctx && styles.tabCtx)}
            onMouseDown={(e) => {
              e.preventDefault();
              setTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
        <span className={styles.grow} />
        <IB icon={Undo2} title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => c().undo().run()} />
        <IB icon={Redo2} title="Redo (Ctrl+Y)" disabled={!s.canRedo} onClick={() => c().redo().run()} />
        <IB
          icon={fullscreen ? Minimize2 : Maximize2}
          title={fullscreen ? "Exit full screen (Esc)" : "Full screen"}
          active={fullscreen}
          onClick={onToggleFullscreen}
        />
      </div>

      <div className={styles.panel}>
        {tab === "home" && (
          <>
            <Group title="Style">
              <select
                className={styles.sel}
                title="Text style"
                value={s.heading}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "p") c().setParagraph().run();
                  else c().toggleHeading({ level: Number(v) }).run();
                }}
              >
                <option value="p">Paragraph</option>
                <option value="1">Heading 1</option>
                <option value="2">Heading 2</option>
                <option value="3">Heading 3</option>
                <option value="4">Heading 4</option>
              </select>
              <select
                className={styles.sel}
                title="Font"
                value={s.fontFamily}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) c().setFontFamily(v).run();
                  else c().unsetFontFamily().run();
                }}
              >
                {FONTS.map((f) => (
                  <option key={f.label} value={f.value}>{f.label}</option>
                ))}
              </select>
              <select
                className={cx(styles.sel, styles.selSm)}
                title="Font size"
                value={s.fontSize}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) c().setFontSize(v).run();
                  else c().unsetFontSize().run();
                }}
              >
                <option value="">Size</option>
                {FONT_SIZES.map((x) => (
                  <option key={x} value={x}>{parseInt(x, 10)}</option>
                ))}
              </select>
            </Group>

            <Group title="Format">
              <IB icon={Bold} title="Bold (Ctrl+B)" active={s.bold} onClick={() => c().toggleBold().run()} />
              <IB icon={Italic} title="Italic (Ctrl+I)" active={s.italic} onClick={() => c().toggleItalic().run()} />
              <IB icon={UnderlineIcon} title="Underline (Ctrl+U)" active={s.underline} onClick={() => c().toggleUnderline().run()} />
              <IB icon={Strikethrough} title="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()} />
              <IB icon={SubIcon} title="Subscript" active={s.sub} onClick={() => c().toggleSubscript().run()} />
              <IB icon={SupIcon} title="Superscript" active={s.sup} onClick={() => c().toggleSuperscript().run()} />
              <IB icon={Code} title="Inline code" active={s.code} onClick={() => c().toggleCode().run()} />
            </Group>

            <Group title="Text colour">
              <SwatchRow
                colors={TEXT_COLORS}
                current={s.color}
                onPick={(col) => c().setColor(col).run()}
                onReset={() => c().unsetColor().run()}
                resetTitle="Remove text colour"
              />
            </Group>

            <Group title="Highlight">
              <SwatchRow
                colors={HIGHLIGHTS}
                current={s.highlight}
                onPick={(col) => c().setHighlight({ color: col }).run()}
                onReset={() => c().unsetHighlight().run()}
                resetTitle="Remove highlight"
              />
            </Group>

            <Group title="Clean">
              <IB icon={RemoveFormatting} label="Clear" title="Clear all formatting" onClick={() => c().unsetAllMarks().clearNodes().run()} />
            </Group>
          </>
        )}

        {tab === "paragraph" && (
          <>
            <Group title="Lists (Tab / Shift+Tab to indent)">
              <IB icon={List} label="Bullets" active={s.bullet} onClick={() => c().toggleBulletList().run()} />
              <IB icon={ListOrdered} label="Numbers" active={s.ordered} onClick={() => c().toggleOrderedList().run()} />
              <IB icon={ListChecks} label="Checklist" active={s.task} onClick={() => c().toggleTaskList().run()} />
              <IB icon={IndentDecrease} title="Outdent" disabled={!s.canLift} onClick={() => indent(-1)} />
              <IB icon={IndentIncrease} title="Indent" disabled={!s.canSink} onClick={() => indent(1)} />
            </Group>

            <Group title="Align">
              <IB icon={AlignLeft} title="Align left" active={s.left} onClick={() => c().setTextAlign("left").run()} />
              <IB icon={AlignCenter} title="Align centre" active={s.center} onClick={() => c().setTextAlign("center").run()} />
              <IB icon={AlignRight} title="Align right" active={s.right} onClick={() => c().setTextAlign("right").run()} />
              <IB icon={AlignJustify} title="Justify" active={s.justify} onClick={() => c().setTextAlign("justify").run()} />
            </Group>

            <Group title="Line spacing">
              <select
                className={cx(styles.sel, styles.selSm)}
                title="Line spacing"
                value={s.lineHeight}
                onChange={(e) => c().setLineHeight(e.target.value || null).run()}
              >
                <option value="">Auto</option>
                {LINE_HEIGHTS.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </Group>

            <Group title="Blocks">
              <IB icon={Quote} label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()} />
              <IB icon={Braces} label="Code" active={s.codeBlock} onClick={() => c().toggleCodeBlock().run()} />
              <IB icon={Minus} label="Divider" onClick={() => c().setHorizontalRule().run()} />
            </Group>
          </>
        )}

        {tab === "insert" && (
          <>
            <Group title="Media">
              <IB big icon={ImagePlus} label="Image" title="Upload an image (you can also paste or drop one)" onClick={onPickImage} />
              <IB big icon={Video} label="Video" title="Embed a YouTube video" onClick={addVideo} />
            </Group>

            <Group title="Table">
              <DropMenu title="Insert a table" width={216} trigger={<><TableIcon size={20} /><span className={styles.ibLabel}>Table</span></>}>
                {(close) => (
                  <GridPicker
                    onPick={(r, cols) => {
                      c().insertTable({ rows: r, cols, withHeaderRow: true }).run();
                      close();
                    }}
                  />
                )}
              </DropMenu>
            </Group>

            <Group title="Extras">
              <IB big icon={LinkIcon} label="Link" active={s.link} onClick={setLink} />
              <DropMenu title="Emoji" width={236} trigger={<><Smile size={20} /><span className={styles.ibLabel}>Emoji</span></>}>
                {(close) => (
                  <div className={styles.emojiGrid}>
                    {EMOJIS.map((em) => (
                      <button
                        type="button"
                        key={em}
                        className={styles.emojiBtn}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          c().insertContent(em).run();
                          close();
                        }}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </DropMenu>
            </Group>

            <Group title={`Images in this post (${s.images.length}), click to select`}>
              {s.images.length === 0 ? (
                <span className={styles.muted}>None yet</span>
              ) : (
                <div className={styles.thumbStrip}>
                  {s.images.map((im, i) => (
                    <button
                      type="button"
                      key={`${im.pos}-${im.src}`}
                      className={styles.miniThumb}
                      title={`Select image ${i + 1}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        c().setNodeSelection(im.pos).scrollIntoView().run();
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={im.src} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </Group>
          </>
        )}

        {tab === "table" && (
          <>
            <Group title="Rows">
              <IB icon={ArrowUp} label="Add above" onClick={() => c().addRowBefore().run()} />
              <IB icon={ArrowDown} label="Add below" onClick={() => c().addRowAfter().run()} />
              <IB icon={Trash2} label="Delete" danger onClick={() => c().deleteRow().run()} />
            </Group>
            <Group title="Columns">
              <IB icon={PanelLeft} label="Add left" onClick={() => c().addColumnBefore().run()} />
              <IB icon={PanelRight} label="Add right" onClick={() => c().addColumnAfter().run()} />
              <IB icon={Trash2} label="Delete" danger onClick={() => c().deleteColumn().run()} />
            </Group>
            <Group title="Cells">
              <IB icon={Merge} label="Merge" title="Select several cells, then merge them" onClick={() => c().mergeCells().run()} />
              <IB icon={Split} label="Split" onClick={() => c().splitCell().run()} />
              <IB icon={TableIcon} label="Header row" onClick={() => c().toggleHeaderRow().run()} />
            </Group>
            <Group title="Table">
              <IB icon={Trash2} label="Delete table" danger onClick={() => c().deleteTable().run()} />
            </Group>
          </>
        )}

        {tab === "image" && (
          <>
            <Group title="Size">
              {[25, 50, 75, 100].map((p) => (
                <IB key={p} label={`${p}%`} active={img.width === p} onClick={() => setImg({ width: `${p}%` })} />
              ))}
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={img.width}
                className={styles.range}
                aria-label="Image width"
                onChange={(e) => setImg({ width: `${e.target.value}%` })}
              />
              <span className={styles.rangeVal}>{img.width}%</span>
            </Group>
            <Group title="Align">
              <IB icon={AlignLeft} title="Left" active={img.align === "left"} onClick={() => setImg({ align: "left" })} />
              <IB icon={AlignCenter} title="Centre" active={img.align === "center"} onClick={() => setImg({ align: "center" })} />
              <IB icon={AlignRight} title="Right" active={img.align === "right"} onClick={() => setImg({ align: "right" })} />
            </Group>
            <Group title="Text wrap">
              <IB icon={PanelLeft} label="Wrap left" title="Image on the left, text flows around it" active={img.align === "float-left"} onClick={() => setImg({ align: "float-left" })} />
              <IB icon={PanelRight} label="Wrap right" title="Image on the right, text flows around it" active={img.align === "float-right"} onClick={() => setImg({ align: "float-right" })} />
            </Group>
            <Group title="Position">
              <IB icon={ArrowUp} label="Move up" onClick={() => moveImage(editor, -1)} />
              <IB icon={ArrowDown} label="Move down" onClick={() => moveImage(editor, 1)} />
            </Group>
            <Group title="More">
              <IB
                label="Alt text"
                title="Image description for accessibility"
                onClick={() => {
                  const alt = window.prompt("Describe this image (for accessibility)", img.alt);
                  if (alt !== null) setImg({ alt });
                }}
              />
              <IB icon={Trash2} label="Delete" danger onClick={() => c().deleteSelection().run()} />
            </Group>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* floating bars                                                       */
/* ------------------------------------------------------------------ */
function TextBubble({ editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      highlight: e.isActive("highlight"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      quote: e.isActive("blockquote"),
    }),
  });
  const c = () => editor.chain().focus();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="textBubble"
      tippyOptions={{ duration: 100, placement: "top", maxWidth: "none" }}
      shouldShow={({ editor: e, from, to }) => from !== to && !e.isActive("image")}
    >
      <div className={styles.bubble}>
        <IB icon={Bold} title="Bold" active={s.bold} onClick={() => c().toggleBold().run()} />
        <IB icon={Italic} title="Italic" active={s.italic} onClick={() => c().toggleItalic().run()} />
        <IB icon={UnderlineIcon} title="Underline" active={s.underline} onClick={() => c().toggleUnderline().run()} />
        <IB icon={Strikethrough} title="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()} />
        <span className={styles.bubbleSep} />
        <IB label="H2" title="Heading 2" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()} />
        <IB label="H3" title="Heading 3" active={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()} />
        <IB icon={Quote} title="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()} />
        <span className={styles.bubbleSep} />
        <IB icon={Highlighter} title="Highlight" active={s.highlight} onClick={() => c().toggleHighlight({ color: "#fff59d" }).run()} />
        <IB
          icon={LinkIcon}
          title="Link"
          active={s.link}
          onClick={() => {
            const prev = editor.getAttributes("link").href || "";
            const url = window.prompt("Link URL (leave empty to remove)", prev);
            if (url === null) return;
            if (url === "") c().extendMarkRange("link").unsetLink().run();
            else c().extendMarkRange("link").setLink({ href: url }).run();
          }}
        />
      </div>
    </BubbleMenu>
  );
}

function ImageBubble({ editor }) {
  const s = useImageState(editor);
  const set = (attrs) => editor.chain().focus().updateAttributes("image", attrs).run();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageBubble"
      tippyOptions={{ duration: 100, placement: "top", maxWidth: "none" }}
      shouldShow={({ editor: e }) => e.isActive("image")}
    >
      <div className={styles.bubble}>
        {[25, 50, 75, 100].map((p) => (
          <IB key={p} label={`${p}%`} active={s.width === p} onClick={() => set({ width: `${p}%` })} />
        ))}
        <span className={styles.bubbleSep} />
        <IB icon={AlignLeft} title="Align left" active={s.align === "left"} onClick={() => set({ align: "left" })} />
        <IB icon={AlignCenter} title="Align centre" active={s.align === "center"} onClick={() => set({ align: "center" })} />
        <IB icon={AlignRight} title="Align right" active={s.align === "right"} onClick={() => set({ align: "right" })} />
        <IB icon={PanelLeft} title="Wrap text, image on the left" active={s.align === "float-left"} onClick={() => set({ align: "float-left" })} />
        <IB icon={PanelRight} title="Wrap text, image on the right" active={s.align === "float-right"} onClick={() => set({ align: "float-right" })} />
        <span className={styles.bubbleSep} />
        <IB icon={ArrowUp} title="Move up" onClick={() => moveImage(editor, -1)} />
        <IB icon={ArrowDown} title="Move down" onClick={() => moveImage(editor, 1)} />
        <IB icon={Trash2} title="Delete image" danger onClick={() => editor.chain().focus().deleteSelection().run()} />
      </div>
    </BubbleMenu>
  );
}

function Counter({ editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e.storage.characterCount.words(),
      chars: e.storage.characterCount.characters(),
    }),
  });
  return (
    <div className={styles.editorFooter}>
      <span>{s.words} words · {s.chars} characters</span>
      <span className={styles.footerHint}>
        Click an image to resize (drag corners), move (drag it) or wrap text · Tab indents lists
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* editor                                                              */
/* ------------------------------------------------------------------ */
export default function RichTextEditor({ value, onChange, onError }) {
  const fileRef = useRef(null);
  const editorRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const insertImageFile = async (file) => {
    try {
      const url = await uploadInlineImage(file);
      // 60% width by default so a new image is never huge
      editorRef.current
        ?.chain()
        .focus()
        .setImage({ src: url, alt: "", width: "60%", align: "center" })
        .run();
    } catch (err) {
      onError?.(err?.data?.detail || "Image upload failed.");
    }
  };

  const editor = useEditor({
    immediatelyRender: false, // required for Next.js SSR
    shouldRerenderOnTransaction: false, // each toolbar piece subscribes to what it needs
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        dropcursor: { color: "#0b3d91", width: 3 },
      }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      ResizableImage,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      FontFamily,
      FontSize,
      LineHeight,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Youtube.configure({ nocookie: true, controls: true, width: 640, height: 360 }),
      Typography,
      CharacterCount,
      Placeholder.configure({ placeholder: "Start writing your post…" }),
    ],
    content: value || "",
    editorProps: {
      attributes: { class: styles.prose },
      handlePaste(_view, event) {
        const files = [...(event.clipboardData?.files || [])].filter((f) =>
          f.type.startsWith("image/")
        );
        if (!files.length) return false;
        files.forEach(insertImageFile);
        return true;
      },
      handleDrop(_view, event, _slice, moved) {
        if (moved) return false; // moving an existing image inside the text
        const files = [...(event.dataTransfer?.files || [])].filter((f) =>
          f.type.startsWith("image/")
        );
        if (!files.length) return false;
        event.preventDefault();
        files.forEach(insertImageFile);
        return true;
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  editorRef.current = editor;

  if (!editor) return <div className={styles.editorLoading}>Loading editor…</div>;

  return (
    <div className={cx(styles.editorWrap, fullscreen && styles.fullscreen)}>
      <div className={styles.toolbarWrap}>
        <Ribbon
          editor={editor}
          onPickImage={() => fileRef.current?.click()}
          fullscreen={fullscreen}
          onToggleFullscreen={() => setFullscreen((f) => !f)}
        />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) insertImageFile(f);
          e.target.value = "";
        }}
      />

      <TextBubble editor={editor} />
      <ImageBubble editor={editor} />

      <EditorContent editor={editor} className={styles.editorArea} />
      <Counter editor={editor} />
    </div>
  );
}