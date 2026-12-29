"use client";

// Type "/" on an empty line to insert a block.
import { useEffect, useRef, useState } from "react";
import styles from "./editor-extras.module.css";

export default function SlashMenu({ editor, onPickImage, onPickAudio }) {
  const [menu, setMenu] = useState(null); // { from, to, query, top, left }
  const [active, setActive] = useState(0);
  const keyRef = useRef(() => false);
  const listRef = useRef(null);

  const chain = () => editor.chain().focus();
  const all = [
    { label: "Text", run: () => chain().setParagraph().run() },
    { label: "Heading 1", run: () => chain().setHeading({ level: 1 }).run() },
    { label: "Heading 2", run: () => chain().setHeading({ level: 2 }).run() },
    { label: "Heading 3", run: () => chain().setHeading({ level: 3 }).run() },
    { label: "Image", run: onPickImage },
    { label: "Audio", run: onPickAudio },
    { label: "Bullet list", run: () => chain().toggleBulletList().run() },
    { label: "Numbered list", run: () => chain().toggleOrderedList().run() },
    { label: "Checklist", run: () => chain().toggleTaskList().run() },
    { label: "Quote", run: () => chain().toggleBlockquote().run() },
    { label: "Table", run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { label: "Divider", run: () => chain().setHorizontalRule().run() },
    { label: "Code block", run: () => chain().toggleCodeBlock().run() },
  ];
  const items = menu ? all.filter((i) => i.label.toLowerCase().includes(menu.query)) : [];

  useEffect(() => {
    const update = () => {
      const { selection } = editor.state;
      const { $from, empty } = selection;
      const text = $from.parent.textContent;
      const match =
        empty && $from.parent.type.name === "paragraph" && $from.parentOffset === $from.parent.content.size
          ? text.match(/^\/([a-z0-9 ]{0,20})$/i)
          : null;
      if (!match) return setMenu(null);
      const c = editor.view.coordsAtPos($from.pos);
      const below = window.innerHeight - c.bottom > 320;
      setActive(0);
      setMenu({
        from: $from.start(),
        to: $from.pos,
        query: match[1].toLowerCase(),
        left: Math.min(c.left, window.innerWidth - 240),
        ...(below ? { top: c.bottom + 6 } : { bottom: window.innerHeight - c.top + 6 }),
      });
    };
    const close = (e) => {
      if (!listRef.current?.contains(e.target)) setMenu(null);
    };
    const onKey = (e) => {
      if (keyRef.current(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const dom = editor.view.dom;
    editor.on("update", update);
    editor.on("selectionUpdate", update);
    dom.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", close, true);
    return () => {
      editor.off("update", update);
      editor.off("selectionUpdate", update);
      dom.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", close, true);
    };
  }, [editor]);

  const pick = (item) => {
    chain().deleteRange({ from: menu.from, to: menu.to }).run();
    setMenu(null);
    item.run();
  };

  keyRef.current = (e) => {
    if (!menu || !items.length) return false;
    if (e.key === "ArrowDown") setActive((a) => (a + 1) % items.length);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + items.length) % items.length);
    else if (e.key === "Enter") pick(items[active]);
    else if (e.key === "Escape") setMenu(null);
    else return false;
    return true;
  };

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!menu || !items.length) return null;

  return (
    <div
      ref={listRef}
      className={styles.slash}
      style={{ top: menu.top, bottom: menu.bottom, left: menu.left }}
      role="listbox"
    >
      {items.map((item, i) => (
        <button
          type="button"
          key={item.label}
          role="option"
          aria-selected={i === active}
          className={i === active ? styles.slashOn : undefined}
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            pick(item);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}