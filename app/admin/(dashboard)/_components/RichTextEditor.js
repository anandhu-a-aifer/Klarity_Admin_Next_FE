"use client";

import { useEffect, useRef, useState } from "react";
import { Extension, Node, mergeAttributes } from "@tiptap/core";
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
  AlignJustify, Quote, Minus, Link as LinkIcon, ImagePlus, Video, Music,
  Table as TableIcon, Smile, RemoveFormatting, Maximize2, Minimize2, Trash2, ArrowUp,
  ArrowDown, Highlighter, Merge, Split, Plus, X, PanelLeft, PanelRight, Move, Pencil,
  Dices, PaintBucket, Palette, Type,
} from "lucide-react";
import { uploadInlineImage, uploadInlineAudio } from "../../../../lib/contentApi";
import styles from "./blog-editor.module.css";
import { UploadGuide, insertImages } from "./imageUpload";
import SlashMenu from "./SlashMenu";
import { startMove } from "./mediaDrag";
import { TextBeside } from "./textBeside";
import { Columns, Column, findColumns, textBothSides, setMiddle, singleColumn } from "./columns";

const cx = (...a) => a.filter(Boolean).join(" ");
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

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
const SHAPES = [
  { label: "Auto", value: null },
  { label: "1:1", value: 1 },
  { label: "4:3", value: 1.333 },
  { label: "3:2", value: 1.5 },
  { label: "16:9", value: 1.778 },
];

/* colour helpers: random colours and a readable text colour for any page colour */
const rnd = (a, b) => a + Math.random() * (b - a);
function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
// kind: "text" (strong, readable), "highlight" (light marker), "page" (soft background)
const randomColor = (kind) =>
  kind === "text" ? hslToHex(rnd(0, 360), rnd(55, 85), rnd(28, 42))
  : kind === "highlight" ? hslToHex(rnd(0, 360), rnd(70, 95), rnd(78, 88))
  : hslToHex(rnd(0, 360), rnd(40, 75), rnd(90, 96));
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.55;
};
const PAGE_COLORS = [
  "#ffffff", "#fff8e1", "#fdecea", "#fce4ec", "#f3e5f5", "#e8eaf6", "#e3f2fd",
  "#e0f7fa", "#e8f5e9", "#f1f8e9", "#fffde7", "#efebe9", "#eceff1", "#1f2937", "#0b3d91", "#14532d",
];
const PAGE_RE = /^\s*<div data-page-bg="(#[0-9a-fA-F]{6})"><\/div>/;
const splitPage = (html) => {
  const m = String(html || "").match(PAGE_RE);
  return m ? { bg: m[1], html: html.replace(PAGE_RE, "") } : { bg: "", html: html || "" };
};
const joinPage = (html, bg) => (html && bg ? `<div data-page-bg="${bg}"></div>${html}` : html);
const pageVars = (bg) =>
  bg
    ? {
        "--page-bg": bg,
        "--page-ink": isDark(bg) ? "#f3f4f6" : "#1f2430",
        "--page-head": isDark(bg) ? "#ffffff" : "#111827",
        "--page-link": isDark(bg) ? "#9cc2ff" : "#0b3d91",
      }
    : undefined;

// Every block that can be resized, aligned and dragged
const MEDIA_NAMES = ["image", "youtube", "audio"];
const kindOf = (name) => (name === "youtube" ? "video" : name);
const widthKey = (name) => (name === "image" ? "width" : "boxWidth");

const YT_URL = /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\/\S+$/i;
function youtubeEmbed(url) {
  const m = String(url || "").match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{6,20})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : "";
}

/* ------------------------------------------------------------------ */
/* custom text extensions                                              */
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
/* resizable media blocks (image, YouTube video, audio)                */
/* ------------------------------------------------------------------ */
const alignAttr = {
  default: "center",
  parseHTML: (el) => el.getAttribute("data-align") || "center",
  renderHTML: (a) => ({ "data-align": a.align }),
};
const boxWidthAttr = (fallback) => ({
  default: fallback,
  parseHTML: (el) => el.getAttribute("data-box-width") || fallback,
  renderHTML: (a) => ({ "data-box-width": a.boxWidth, style: `width: ${a.boxWidth}` }),
});

// Where on the screen to put the resize handles
function handleDirs(kind, align) {
  const left = align === "left" || align === "float-left";
  const right = align === "right" || align === "float-right";
  const corners = left ? ["ne", "se"] : right ? ["nw", "sw"] : ["nw", "ne", "sw", "se"];
  const edges = left ? ["e"] : right ? ["w"] : ["e", "w"];
  if (kind === "image") return [...corners, ...edges, "s"]; // s = height only
  if (kind === "video") return [...corners, ...edges];
  return edges; // audio: width only
}

function measure(box) {
  const pm = box.closest("[data-column]") || box.closest(".ProseMirror");
  const cs = getComputedStyle(pm);
  const inner = pm.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const r = box.getBoundingClientRect();
  return { inner, w: r.width, h: r.height };
}

function trackPointer(startEvent, onMove, onEnd) {
  const startX = startEvent.clientX;
  const startY = startEvent.clientY;
  const move = (ev) => onMove(ev.clientX - startX, ev.clientY - startY);
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    onEnd();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}

function MediaView({ kind, node, updateAttributes, selected, editor, getPos }) {
  const attrs = node.attrs;
  const align = attrs.align || "center";
  const wKey = kind === "image" ? "width" : "boxWidth";
  const boxRef = useRef(null);
  const [live, setLive] = useState(null);

  const basePct = parseInt(attrs[wKey], 10);
  const pct = live ? live.pct : Number.isFinite(basePct) ? basePct : 100;
  const aspect = kind === "image" ? (live ? live.aspect : attrs.aspect) : null;
  const minPct = kind === "audio" ? 30 : 10;

  const startResize = (e, dir) => {
    e.preventDefault();
    e.stopPropagation();
    const box = boxRef.current;
    if (!box) return;
    const m = measure(box);
    const factor = align === "center" ? 2 : 1; // a centred block grows on both sides
    const sign = dir.includes("w") ? -1 : 1;
    const natural = kind === "image" ? attrs.aspect || m.w / m.h : 16 / 9;
    let last = {
      pct: Math.round((m.w / m.inner) * 100),
      aspect: kind === "image" ? attrs.aspect || null : null,
      h: Math.round(m.h),
    };

    const wasDraggable = box.draggable;
    box.draggable = false; // stop the browser from starting a drag while resizing
    document.body.style.userSelect = "none";
    document.body.dataset.mediaBusy = "1";

    trackPointer(
      e,
      (dx, dy) => {
        if (dir === "s") {
          // height only: keep the width, change the shape of the picture
          const h = Math.max(48, m.h + dy);
          last = { pct: last.pct, aspect: Math.round(clamp(m.w / h, 0.2, 6) * 1000) / 1000, h: Math.round(h) };
        } else {
          // width (edges) or width + height together (corners keep the shape)
          const p = clamp(Math.round(((m.w + sign * factor * dx) / m.inner) * 100), minPct, 100);
          last = {
            pct: p,
            aspect: last.aspect,
            h: Math.round((p / 100) * m.inner / (last.aspect || natural)),
          };
        }
        setLive(last);
      },
      () => {
        box.draggable = wasDraggable;
        document.body.style.userSelect = "";
        delete document.body.dataset.mediaBusy;
        if (kind === "image") updateAttributes({ width: `${last.pct}%`, aspect: last.aspect });
        else updateAttributes({ boxWidth: `${last.pct}%` });
        setLive(null);
      }
    );
  };

  let content;
  if (kind === "image") {
    content = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={attrs.src}
        alt={attrs.alt || ""}
        draggable={false}
        style={aspect ? { aspectRatio: aspect, objectFit: attrs.fit || "cover" } : undefined}
      />
    );
  } else if (kind === "video") {
    const embed = youtubeEmbed(attrs.src);
    content = embed ? (
      <iframe src={embed} title="YouTube video" tabIndex={-1} />
    ) : (
      <div className={styles.mediaEmpty}>This video link isn&apos;t valid</div>
    );
  } else {
    content = <audio src={attrs.src} controls preload="none" />;
  }

  const isAudio = kind === "audio";
  const dragProps = {
    onPointerDown: (e) => {
      // audio moves by its grip only, so its play controls keep working
      if (isAudio && !e.target.closest(`.${styles.grip}`)) return;
      startMove(e, editor, getPos);
    },
    onDragStart: (e) => e.preventDefault(),
    style: { touchAction: "none", cursor: isAudio ? undefined : "grab" },
  };

  return (
    <NodeViewWrapper
      className={cx(styles.imgWrap, isAudio && styles.audioWrap, selected && styles.imgSelected)}
      data-align={align}
      data-kind={kind}
      style={{ width: `${pct}%`, transition: live ? "none" : "width 0.18s ease" }}
    >
      <div
        className={cx(styles.imgBox, kind === "video" && styles.videoBox, isAudio && styles.audioBox)}
        ref={boxRef}
        contentEditable={false}
        {...dragProps}
      >
        {isAudio ? (
          <span className={cx(styles.grip, styles.gripInline)} title="Drag to move this audio">
            <Move size={14} />
          </span>
        ) : (
          <span className={styles.grip} title="Drag to move">
            <Move size={14} />
          </span>
        )}
        {content}
        {selected &&
          handleDirs(kind, align).map((d) => (
            <span
              key={d}
              className={cx(styles.handle, styles[`h${d}`])}
              onPointerDown={(e) => startResize(e, d)}
            />
          ))}
        {live && (
          <span className={styles.sizeTag}>
            {kind === "image" ? `${live.pct}% × ${live.h}px` : `${live.pct}%`}
          </span>
        )}
      </div>
    </NodeViewWrapper>
  );
}

const ImageView = (props) => <MediaView kind="image" {...props} />;
const VideoView = (props) => <MediaView kind="video" {...props} />;
const AudioView = (props) => <MediaView kind="audio" {...props} />;

const ResizableImage = Image.extend({
  draggable: false,
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.getAttribute("width"),
        renderHTML: (a) => (a.width ? { width: a.width, style: `width: ${a.width}` } : {}),
      },
      align: alignAttr,
      // width / height ratio, set when the height is changed on its own
      aspect: {
        default: null,
        parseHTML: (el) => parseFloat(el.getAttribute("data-aspect")) || null,
        renderHTML: (a) =>
          a.aspect
            ? { "data-aspect": a.aspect, style: `aspect-ratio: ${a.aspect}; object-fit: ${a.fit || "cover"}` }
            : {},
      },
      fit: {
        default: "cover",
        parseHTML: (el) => el.getAttribute("data-fit") || "cover",
        renderHTML: (a) => (a.aspect && a.fit && a.fit !== "cover" ? { "data-fit": a.fit } : {}),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

const ResizableYoutube = Youtube.extend({
  draggable: false,
  addAttributes() {
    return {
      ...this.parent?.(),
      boxWidth: boxWidthAttr("75%"),
      align: alignAttr,
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(VideoView);
  },
});

const AudioBlock = Node.create({
  name: "audio",
  group: "block",
  atom: true,
  draggable: false,
  selectable: true,
  addAttributes() {
    return {
      src: { default: null },
      boxWidth: boxWidthAttr("100%"),
      align: alignAttr,
    };
  },
  parseHTML() {
    return [{ tag: "audio[src]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["audio", mergeAttributes({ controls: "", preload: "none" }, HTMLAttributes)];
  },
  addNodeView() {
    return ReactNodeViewRenderer(AudioView);
  },
});

// After inserting a media block, select it so its handles and ribbon tab appear straight away
function selectLastMedia(editor) {
  const { state } = editor;
  const { $from } = state.selection;
  let pos = $from.pos;
  let before = $from.nodeBefore;
  if (!before || !MEDIA_NAMES.includes(before.type.name)) {
    if ($from.depth === 0) return;
    pos = $from.before();
    before = state.doc.resolve(pos).nodeBefore;
  }
  if (before && MEDIA_NAMES.includes(before.type.name)) {
    editor.chain().setNodeSelection(pos - before.nodeSize).run();
  }
}

// Make the selected picture / video sit on one side so something else can go next to it
function prepareBeside(editor, name) {
  const key = widthKey(name);
  const a = editor.getAttributes(name);
  const align = a.align === "float-right" ? "float-right" : "float-left";
  const pct = Math.min(parseInt(a[key], 10) || 100, 45);
  editor.chain().focus().updateAttributes(name, { align, [key]: `${pct}%` }).run();
}

function addTextBeside(editor, name) {
  prepareBeside(editor, name);
  const { state } = editor;
  const after = state.selection.to;
  const next = state.doc.nodeAt(after);
  if (next && next.type.name === "paragraph" && next.content.size === 0) {
    editor.chain().focus().setTextSelection(after + 1).run();
  } else {
    editor.chain().insertContentAt(after, { type: "paragraph" }).focus().setTextSelection(after + 1).run();
  }
}

/* ------------------------------------------------------------------ */
/* moving media: arrows and free drag-and-drop                         */
/* ------------------------------------------------------------------ */
function moveMedia(editor, dir) {
  const { state, view } = editor;
  const sel = state.selection;
  if (!(sel instanceof NodeSelection) || !MEDIA_NAMES.includes(sel.node.type.name)) return;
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

// The media block being dragged inside the editor, if any
function draggedMedia(view) {
  const slice = view.dragging && view.dragging.slice;
  if (!slice || slice.content.childCount !== 1) return null;
  const node = slice.content.firstChild;
  return MEDIA_NAMES.includes(node.type.name) ? node : null;
}

// Dropping on the left / right third wraps text around it, the middle centres it
function zoneOf(view, event) {
  const rect = view.dom.getBoundingClientRect();
  const cs = getComputedStyle(view.dom);
  const left = rect.left + parseFloat(cs.paddingLeft);
  const width = rect.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const x = (event.clientX - left) / width;
  return x < 0.3 ? "left" : x > 0.7 ? "right" : "center";
}

function alignForZone(name, zone) {
  const canWrap = name !== "audio";
  if (zone === "left") return canWrap ? "float-left" : "left";
  if (zone === "right") return canWrap ? "float-right" : "right";
  return "center";
}

function dropMedia(view, event, slice) {
  if (slice.content.childCount !== 1) return false;
  const node = slice.content.firstChild;
  if (!MEDIA_NAMES.includes(node.type.name)) return false;
  const sel = view.state.selection;
  if (!(sel instanceof NodeSelection) || sel.node.type.name !== node.type.name) return false;

  const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
  if (!coords) return false;

  // Work out the gap between two top-level blocks that is closest to the pointer
  const $p = view.state.doc.resolve(coords.pos);
  let insertAt;
  if ($p.depth === 0) {
    insertAt = $p.pos;
  } else {
    const start = $p.before(1);
    const dom = view.nodeDOM(start);
    const r = dom && dom.getBoundingClientRect ? dom.getBoundingClientRect() : null;
    insertAt = r && event.clientY < r.top + r.height / 2 ? start : $p.after(1);
  }

  const align = alignForZone(node.type.name, zoneOf(view, event));
  const moved = node.type.create({ ...node.attrs, align }, null, node.marks);

  let tr = view.state.tr.delete(sel.from, sel.to);
  const at = tr.mapping.map(insertAt);
  tr = tr.insert(at, moved);
  tr = tr.setSelection(NodeSelection.create(tr.doc, at)).scrollIntoView();
  view.dispatch(tr);
  view.dom.removeAttribute("data-zone");
  return true;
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

function SwatchRow({ colors, current, onPick, onReset, resetTitle, onRandom }) {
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
      {onRandom && (
        <button
          type="button"
          className={styles.swReset}
          title="Pick a random colour"
          onMouseDown={(e) => {
            e.preventDefault();
            onRandom();
          }}
        >
          <Dices size={12} />
        </button>
      )}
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

function DropMenu({ trigger, title, width, children, small }) {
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
        className={cx(styles.ib, !small && styles.ibBig, open && styles.ibOn)}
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
/* in-page input dialog (replaces the browser's window.prompt)         */
/* ------------------------------------------------------------------ */
function InputDialog({ config, onClose }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (config && !dialog.open) {
      setValue(config.initial || "");
      setProblem("");
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.select());
    }
    if (!config && dialog.open) dialog.close();
  }, [config]);

  const submit = (e) => {
    e.preventDefault();
    const v = value.trim();
    const bad = config.validate ? config.validate(v) : "";
    if (bad) return setProblem(bad);
    const result = config.onSubmit(v);
    if (typeof result === "string" && result) return setProblem(result);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dlg}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {config && (
        <form className={styles.dlgPanel} onSubmit={submit}>
          <h2 className={styles.dlgTitle}>{config.title}</h2>
          <label className={styles.dlgLabel} htmlFor="editor-dialog-input">{config.label}</label>
          <input
            id="editor-dialog-input"
            ref={inputRef}
            className={styles.dlgInput}
            value={value}
            placeholder={config.placeholder}
            onChange={(e) => {
              setValue(e.target.value);
              setProblem("");
            }}
            autoComplete="off"
            spellCheck={false}
          />
          {config.hint && <p className={styles.dlgHint}>{config.hint}</p>}
          {problem && <p className={styles.dlgErr} role="alert">{problem}</p>}
          <div className={styles.dlgFooter}>
            {config.extra && (
              <button
                type="button"
                className={cx(styles.dlgBtn, styles.dlgDanger)}
                onClick={() => {
                  config.extra.run();
                  onClose();
                }}
              >
                {config.extra.label}
              </button>
            )}
            <span className={styles.grow} />
            <button type="button" className={cx(styles.dlgBtn, styles.dlgGhost)} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={cx(styles.dlgBtn, styles.dlgPrimary)}>
              {config.submitLabel || "OK"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function askLink(editor, ask) {
  const prev = editor.getAttributes("link").href || "";
  ask({
    title: prev ? "Edit link" : "Add a link",
    label: "Link address",
    initial: prev,
    placeholder: "https://example.com",
    submitLabel: prev ? "Update link" : "Add link",
    hint: "Select some text first to turn it into a link.",
    validate: (v) =>
      /^(https?:\/\/|mailto:)\S+$/i.test(v) ? "" : "Enter a full address starting with http:// or https://",
    onSubmit: (v) => {
      const c = editor.chain().focus();
      if (editor.state.selection.empty && !editor.isActive("link")) {
        // nothing selected: insert the address itself as a link
        c.insertContent({ type: "text", text: v, marks: [{ type: "link", attrs: { href: v } }] }).run();
      } else {
        c.extendMarkRange("link").setLink({ href: v }).run();
      }
    },
    extra: prev ? { label: "Remove link", run: () => editor.chain().focus().extendMarkRange("link").unsetLink().run() } : null,
  });
}

function askVideo(editor, ask, current) {
  ask({
    title: current ? "Change video link" : "Embed a YouTube video",
    label: "YouTube link",
    initial: current || "",
    placeholder: "https://www.youtube.com/watch?v=...",
    submitLabel: current ? "Update video" : "Embed video",
    hint: "Paste a youtube.com or youtu.be address.",
    validate: (v) => (YT_URL.test(v) && youtubeEmbed(v) ? "" : "That doesn't look like a YouTube link."),
    onSubmit: (v) => {
      if (current) {
        editor.chain().focus().updateAttributes("youtube", { src: v }).run();
        return;
      }
      const ok = editor
        .chain()
        .focus()
        .setYoutubeVideo({ src: v, width: 640, height: 360, boxWidth: "75%", align: "center" })
        .run();
      if (!ok) return "That doesn't look like a YouTube link.";
      selectLastMedia(editor);
    },
  });
}

/* ------------------------------------------------------------------ */
/* contextual tab for the selected image / video / audio               */
/* ------------------------------------------------------------------ */
function MediaTab({ editor, name, ask, onPickBeside }) {
  const kind = kindOf(name);
  const key = widthKey(name);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const a = e.getAttributes(name);
      return {
        pct: parseInt(a[key], 10) || 100,
        align: a.align || "center",
        alt: a.alt || "",
        aspect: a.aspect || null,
        fit: a.fit || "cover",
        src: a.src || "",
      };
    },
  });
  const set = (attrs) => editor.chain().focus().updateAttributes(name, attrs).run();
  const setPct = (p) => set({ [key]: `${p}%` });
  const minPct = kind === "audio" ? 30 : 10;
  const presets = kind === "audio" ? [50, 75, 100] : [25, 50, 75, 100];
  const canWrap = kind !== "audio";

  return (
    <>
      <Group title="Size (drag the handles on the page too)">
        {presets.map((p) => (
          <IB key={p} label={`${p}%`} active={s.pct === p} onClick={() => setPct(p)} />
        ))}
        <input
          type="range"
          min={minPct}
          max="100"
          step="5"
          value={s.pct}
          className={styles.range}
          aria-label="Width"
          onChange={(e) => setPct(e.target.value)}
        />
        <span className={styles.rangeVal}>{s.pct}%</span>
      </Group>

      {kind === "image" && (
        <Group title="Height / shape">
          {SHAPES.map((sh) => (
            <IB
              key={sh.label}
              label={sh.label}
              active={sh.value === null ? !s.aspect : Math.abs((s.aspect || 0) - sh.value) < 0.01}
              onClick={() => set({ aspect: sh.value })}
            />
          ))}
          <IB label="Crop" title="Crop the picture to fit its shape" active={s.fit === "cover"} disabled={!s.aspect} onClick={() => set({ fit: "cover" })} />
          <IB label="Stretch" title="Stretch the picture to fit its shape" active={s.fit === "fill"} disabled={!s.aspect} onClick={() => set({ fit: "fill" })} />
        </Group>
      )}

      <Group title="Align">
        <IB icon={AlignLeft} title="Left" active={s.align === "left"} onClick={() => set({ align: "left" })} />
        <IB icon={AlignCenter} title="Centre" active={s.align === "center"} onClick={() => set({ align: "center" })} />
        <IB icon={AlignRight} title="Right" active={s.align === "right"} onClick={() => set({ align: "right" })} />
      </Group>

      {canWrap && (
        <Group title="Text wrap">
          <IB icon={PanelLeft} label="Wrap left" title="Sits on the left, text flows around it" active={s.align === "float-left"} onClick={() => set({ align: "float-left" })} />
          <IB icon={PanelRight} label="Wrap right" title="Sits on the right, text flows around it" active={s.align === "float-right"} onClick={() => set({ align: "float-right" })} />
        </Group>
      )}

      {canWrap && (
        <Group title="Add beside it">
          <IB icon={Type} label="Text" title="Put a text box next to this, ready to type" onClick={() => addTextBeside(editor, name)} />
          {kind === "image" && (
            <IB
              icon={ImagePlus}
              label="Image"
              title="Choose another picture to sit side by side with this one"
              onClick={() => {
                prepareBeside(editor, name);
                onPickBeside();
              }}
            />
          )}
        </Group>
      )}

      <Group title="Position (or just drag it)">
        <IB icon={ArrowUp} label="Up" onClick={() => moveMedia(editor, -1)} />
        <IB icon={ArrowDown} label="Down" onClick={() => moveMedia(editor, 1)} />
      </Group>

      <Group title="More">
        {kind === "image" && (
          <IB
            icon={Pencil}
            label="Alt text"
            title="Image description for accessibility"
            onClick={() =>
              ask({
                title: "Image description",
                label: "Describe this image (for accessibility)",
                initial: s.alt,
                placeholder: "A team meeting in the office",
                submitLabel: "Save",
                onSubmit: (v) => set({ alt: v }),
              })
            }
          />
        )}
        {kind === "video" && (
          <IB icon={Pencil} label="Change link" onClick={() => askVideo(editor, ask, s.src)} />
        )}
        <IB icon={Trash2} label="Delete" danger onClick={() => editor.chain().focus().deleteSelection().run()} />
      </Group>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* ribbon                                                              */
/* ------------------------------------------------------------------ */
function Ribbon({ editor, ask, onPickImage, onPickBeside, onPickAudio, fullscreen, onToggleFullscreen, pageBg, onPageBg }) {
  const [tab, setTab] = useState("home");

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ts = e.getAttributes("textStyle");
      const media = [];
      e.state.doc.descendants((n, pos) => {
        if (MEDIA_NAMES.includes(n.type.name)) media.push({ pos, type: n.type.name, src: n.attrs.src });
      });
      return {
        media,
        selectedMedia: MEDIA_NAMES.find((n) => e.isActive(n)) || "",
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
      };
    },
  });

  // The Table / Image / Video / Audio tab opens by itself when you click into one
  useEffect(() => {
    if (s.selectedMedia) setTab(kindOf(s.selectedMedia));
    else if (s.inTable) setTab("table");
    else setTab((t) => (["image", "video", "audio", "table"].includes(t) ? "home" : t));
  }, [s.selectedMedia, s.inTable]);

  const c = () => editor.chain().focus();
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
    ...(s.selectedMedia
      ? [{ id: kindOf(s.selectedMedia), label: kindOf(s.selectedMedia)[0].toUpperCase() + kindOf(s.selectedMedia).slice(1), ctx: true }]
      : []),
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
                onRandom={() => c().setColor(randomColor("text")).run()}
              />
            </Group>

            <Group title="Highlight">
              <SwatchRow
                colors={HIGHLIGHTS}
                current={s.highlight}
                onPick={(col) => c().setHighlight({ color: col }).run()}
                onReset={() => c().unsetHighlight().run()}
                resetTitle="Remove highlight"
                onRandom={() => c().setHighlight({ color: randomColor("highlight") }).run()}
              />
            </Group>

            <Group title="Page colour (whole post)">
              <SwatchRow
                colors={PAGE_COLORS}
                current={pageBg}
                onPick={onPageBg}
                onReset={() => onPageBg("")}
                resetTitle="Back to white"
                onRandom={() => onPageBg(randomColor("page"))}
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
              <IB big icon={Video} label="Video" title="Embed a YouTube video" onClick={() => askVideo(editor, ask)} />
              <IB big icon={Music} label="Audio" title="Upload an audio file (mp3, wav, ogg, m4a)" onClick={onPickAudio} />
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
              <IB big icon={LinkIcon} label="Link" active={s.link} onClick={() => askLink(editor, ask)} />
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

            <Group title={`Media in this post (${s.media.length}), click to select`}>
              {s.media.length === 0 ? (
                <span className={styles.muted}>None yet</span>
              ) : (
                <div className={styles.thumbStrip}>
                  {s.media.map((m, i) => (
                    <button
                      type="button"
                      key={`${m.pos}-${m.src}`}
                      className={styles.miniThumb}
                      title={`Select ${kindOf(m.type)} ${i + 1}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        c().setNodeSelection(m.pos).scrollIntoView().run();
                      }}
                    >
                      {m.type === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.src} alt="" />
                      ) : m.type === "youtube" ? (
                        <Video size={18} />
                      ) : (
                        <Music size={18} />
                      )}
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

        {s.selectedMedia && tab === kindOf(s.selectedMedia) && (
          <MediaTab editor={editor} name={s.selectedMedia} ask={ask} onPickBeside={onPickBeside} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* floating bars                                                       */
/* ------------------------------------------------------------------ */
function TextBubble({ editor, ask }) {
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
      shouldShow={({ editor: e, from, to }) => from !== to && !MEDIA_NAMES.some((n) => e.isActive(n))}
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
        <DropMenu
          small
          title="Text colour and highlight"
          trigger={<Palette size={17} />}
          width={270}
        >
          {() => (
            <>
              <div className={styles.gridLabel} style={{ marginTop: 0, textAlign: "left" }}>Text colour</div>
              <SwatchRow
                colors={TEXT_COLORS}
                onPick={(col) => c().setColor(col).run()}
                onReset={() => c().unsetColor().run()}
                resetTitle="Remove text colour"
                onRandom={() => c().setColor(randomColor("text")).run()}
              />
              <div className={styles.gridLabel} style={{ textAlign: "left" }}>Highlight</div>
              <SwatchRow
                colors={HIGHLIGHTS}
                onPick={(col) => c().setHighlight({ color: col }).run()}
                onReset={() => c().unsetHighlight().run()}
                resetTitle="Remove highlight"
                onRandom={() => c().setHighlight({ color: randomColor("highlight") }).run()}
              />
            </>
          )}
        </DropMenu>
        <IB icon={Highlighter} title="Highlight" active={s.highlight} onClick={() => c().toggleHighlight({ color: "#fff59d" }).run()} />
        <IB icon={LinkIcon} title="Link" active={s.link} onClick={() => askLink(editor, ask)} />
      </div>
    </BubbleMenu>
  );
}

function MediaBubble({ editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const name = MEDIA_NAMES.find((n) => e.isActive(n)) || "";
      const a = name ? e.getAttributes(name) : {};
      return {
        name,
        pct: parseInt(a[widthKey(name)], 10) || 100,
        align: a.align || "center",
        mid: findColumns(e.state)?.node.attrs.mid || "",
        topLevel: e.state.selection.$from.depth === 0,
      };
    },
  });
  const set = (attrs) => editor.chain().focus().updateAttributes(s.name, attrs).run();
  const key = widthKey(s.name);
  const audio = s.name === "audio";

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="mediaBubble"
      tippyOptions={{ duration: 100, placement: "top", maxWidth: "none" }}
      shouldShow={({ editor: e }) => MEDIA_NAMES.some((n) => e.isActive(n))}
    >
      <div className={styles.bubble}>
        {(audio ? [50, 75, 100] : [25, 50, 75, 100]).map((p) => (
          <IB key={p} label={`${p}%`} active={s.pct === p} onClick={() => set({ [key]: `${p}%` })} />
        ))}
        <span className={styles.bubbleSep} />
        <IB icon={AlignLeft} title="Align left" active={s.align === "left"} onClick={() => set({ align: "left" })} />
        <IB icon={AlignCenter} title="Align centre" active={s.align === "center"} onClick={() => set({ align: "center" })} />
        <IB icon={AlignRight} title="Align right" active={s.align === "right"} onClick={() => set({ align: "right" })} />
        {!audio && (
          <>
            <IB icon={PanelLeft} title="Wrap text, on the left" active={s.align === "float-left"} onClick={() => set({ align: "float-left" })} />
            <IB icon={PanelRight} title="Wrap text, on the right" active={s.align === "float-right"} onClick={() => set({ align: "float-right" })} />
          </>
        )}
        <span className={styles.bubbleSep} />
        {s.name === "image" && s.topLevel && (
          <IB label="Text both sides" onClick={() => textBothSides(editor)} />
        )}
        {s.mid && (
          <>
            {["30", "40", "50"].map((m) => (
              <IB key={m} label={`Middle ${m}%`} active={s.mid === m} onClick={() => setMiddle(editor, m)} />
            ))}
            <IB label="Single column" onClick={() => singleColumn(editor)} />
          </>
        )}
        <IB icon={ArrowUp} title="Move up" onClick={() => moveMedia(editor, -1)} />
        <IB icon={ArrowDown} title="Move down" onClick={() => moveMedia(editor, 1)} />
        <IB icon={Trash2} title="Delete" danger onClick={() => editor.chain().focus().deleteSelection().run()} />
      </div>
    </BubbleMenu>
  );
}

function Counter({ editor, status }) {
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
      {status ? (
        <span className={styles.footerStatus}>{status}</span>
      ) : (
        <span className={styles.footerHint}>
          Drag an image, video or audio anywhere: drop on the left or right edge to wrap text around it
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* editor                                                              */
/* ------------------------------------------------------------------ */
export default function RichTextEditor({ value, onChange, onError }) {
  const imageFileRef = useRef(null);
  const audioFileRef = useRef(null);
  const editorRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [status, setStatus] = useState("");
  const initial = useRef(splitPage(value));
  const besideRef = useRef(false);
  const bgRef = useRef(initial.current.bg);
  const [pageBg, setPageBg] = useState(initial.current.bg);

  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !document.querySelector("dialog[open]") && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const addImages = (files, drop) =>
    insertImages(editorRef.current, files, {
      upload: uploadInlineImage,
      onError,
      onStatus: setStatus,
      drop,
    });

  const insertImageBeside = async (file) => {
    setStatus("Uploading image…");
    try {
      const url = await uploadInlineImage(file);
      const ed = editorRef.current;
      const sel = ed?.state.selection;
      if (sel instanceof NodeSelection && MEDIA_NAMES.includes(sel.node.type.name)) {
        // goes right after the picture it is meant to sit next to, on the opposite side
        const side = sel.node.attrs.align === "float-right" ? "float-left" : "float-right";
        const at = sel.to;
        // both pictures get the same width so they fill the row together
        ed.chain()
          .updateAttributes(sel.node.type.name, { [widthKey(sel.node.type.name)]: "47%" })
          .insertContentAt(at, { type: "image", attrs: { src: url, alt: "", width: "47%", align: side } })
          .setNodeSelection(at)
          .run();
        return;
      }
      // the picture was deselected while uploading: add it normally
      ed?.chain().focus().setImage({ src: url, alt: "", width: "60%", align: "center" }).run();
    } catch (err) {
      onError?.(err?.data?.detail || "Image upload failed.");
    } finally {
      setStatus("");
    }
  };

  const insertAudioFile = async (file) => {
    setStatus("Uploading audio…");
    try {
      const url = await uploadInlineAudio(file);
      editorRef.current
        ?.chain()
        .focus()
        .insertContent({ type: "audio", attrs: { src: url, boxWidth: "100%", align: "center" } })
        .run();
      if (editorRef.current) selectLastMedia(editorRef.current);
    } catch (err) {
      onError?.(err?.data?.detail || "Audio upload failed.");
    } finally {
      setStatus("");
    }
  };

  const handleFiles = (files, drop) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    const audio = files.filter((f) => f.type.startsWith("audio/"));
    if (images.length) addImages(images, drop);
    audio.forEach(insertAudioFile);
    return images.length + audio.length > 0;
  };

  const editor = useEditor({
    immediatelyRender: false, // required for Next.js SSR
    shouldRerenderOnTransaction: false, // each toolbar piece subscribes to what it needs
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        dropcursor: false, // UploadGuide draws the drop line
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
      ResizableYoutube.configure({ nocookie: true, controls: true, width: 640, height: 360 }),
      AudioBlock,
      Typography,
      CharacterCount,
      UploadGuide,
      TextBeside,
      Columns,
      Column,
      Placeholder.configure({ placeholder: "Start writing, or type / for blocks…" }),
    ],
    content: initial.current.html,
    editorProps: {
      attributes: { class: styles.prose },
      handlePaste(_view, event) {
        const files = [...(event.clipboardData?.files || [])];
        return files.length ? handleFiles(files) : false;
      },
      handleDrop(view, event, slice, moved) {
        if (moved) return dropMedia(view, event, slice); // moving a block inside the text
        const files = [...(event.dataTransfer?.files || [])];
        if (!files.length) return false;
        if (!handleFiles(files, { x: event.clientX, y: event.clientY })) return false;
        event.preventDefault();
        return true;
      },
      handleDOMEvents: {
        // Shows which third of the page the block would land in
        dragover(view, event) {
          if (draggedMedia(view)) view.dom.setAttribute("data-zone", zoneOf(view, event));
          return false;
        },
        dragleave(view, event) {
          if (!view.dom.contains(event.relatedTarget)) view.dom.removeAttribute("data-zone");
          return false;
        },
        dragend(view) {
          view.dom.removeAttribute("data-zone");
          return false;
        },
        drop(view) {
          view.dom.removeAttribute("data-zone");
          return false;
        },
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : joinPage(editor.getHTML(), bgRef.current)),
  });
  editorRef.current = editor;

  const changePageBg = (col) => {
    bgRef.current = col;
    setPageBg(col);
    if (editor) onChange(editor.isEmpty ? "" : joinPage(editor.getHTML(), col));
  };

  if (!editor) return <div className={styles.editorLoading}>Loading editor…</div>;

  return (
    <div className={cx(styles.editorWrap, fullscreen && styles.fullscreen)}>
      <div className={styles.toolbarWrap}>
        <Ribbon
          editor={editor}
          ask={setDialog}
          onPickImage={() => {
            besideRef.current = false;
            imageFileRef.current?.click();
          }}
          onPickBeside={() => {
            besideRef.current = true;
            imageFileRef.current?.click();
          }}
          pageBg={pageBg}
          onPageBg={changePageBg}
          onPickAudio={() => audioFileRef.current?.click()}
          fullscreen={fullscreen}
          onToggleFullscreen={() => setFullscreen((f) => !f)}
        />
      </div>

      <input
        ref={imageFileRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          const beside = besideRef.current;
          besideRef.current = false;
          const files = [...(e.target.files || [])];
          if (f && beside) insertImageBeside(f);
          else if (files.length) addImages(files);
          e.target.value = "";
        }}
      />
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,.mp3,.wav,.ogg,.m4a,.aac"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) insertAudioFile(f);
          e.target.value = "";
        }}
      />

      <TextBubble editor={editor} ask={setDialog} />
      <MediaBubble editor={editor} />
      <SlashMenu
        editor={editor}
        onPickImage={() => {
          besideRef.current = false;
          imageFileRef.current?.click();
        }}
        onPickAudio={() => audioFileRef.current?.click()}
      />

      <EditorContent editor={editor} className={styles.editorArea} style={pageVars(pageBg)} />
      <Counter editor={editor} status={status} />

      <InputDialog config={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}