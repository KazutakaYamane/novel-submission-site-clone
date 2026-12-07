"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import styles from "./work-list-menu.module.css";

type WorkListMenuOption = { label: string; href: string; current: boolean; count?: number };

// 本家の「全ての小説 ⌄」「更新日が新しい順 ⌄」。ボタンに今の値を出し、押すと選択肢のリンクを並べる
export function WorkListMenu({ name, options }: { name: string; options: WorkListMenuOption[] }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const current = options.find((option) => option.current) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        className={styles.button}
        onClick={() => setOpen(!open)}
      >
        {current.label}
        <svg className={styles.chevron} viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1.5 3.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>
      <ul id={menuId} role="list" aria-label={name} hidden={!open} className={styles.menu}>
        {options.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              aria-current={option.current || undefined}
              className={option.current ? styles.currentItem : styles.item}
              onClick={() => setOpen(false)}
            >
              {option.current && (
                <svg className={styles.check} viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M2 6.5l2.5 2.5L10 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              )}
              {option.label}
              {option.count !== undefined && <span className={styles.count}>{option.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
