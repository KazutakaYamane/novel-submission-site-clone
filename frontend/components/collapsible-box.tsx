"use client";
import { useId, useState, type ReactNode } from "react";
import styles from "./collapsible-box.module.css";

// 本家のワークスペースの箱。見出しのボタンで中身を開閉する。開閉の状態は残さない。
// dashboard: ダッシュボードの箱。summary: 作品の管理の「小説情報」「小説設定」(角丸、見出しは高さ 30、右に aside)
export function CollapsibleBox({
  title,
  variant = "dashboard",
  aside,
  className,
  children,
}: {
  title: string;
  variant?: "dashboard" | "summary";
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const contentId = useId();
  return (
    <section aria-label={title} className={`${styles.box} ${styles[variant]} ${className ?? ""}`}>
      <div className={styles.header}>
        <h2 className={styles.heading}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={contentId}
            className={styles.toggle}
            onClick={() => setOpen(!open)}
          >
            <svg className={open ? styles.chevronOpen : styles.chevron} viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            {title}
          </button>
        </h2>
        {aside}
      </div>
      <div id={contentId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
