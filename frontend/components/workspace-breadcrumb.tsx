import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./workspace-breadcrumb.module.css";

// 本家の「小説 > 作品名 > 編集」。最後の項目をページの見出しにする。aside は右端に置く(作品の管理の歯車、作品の設定のタブ)
export function WorkspaceBreadcrumb({
  parents,
  current,
  aside,
}: {
  parents: { label: string; href: string }[];
  current: string;
  aside?: ReactNode;
}) {
  return (
    <div className={styles.header}>
      <nav aria-label="パンくずリスト" className={styles.breadcrumb}>
        <ol role="list" className={styles.list}>
          {parents.map((parent) => (
            <li key={parent.href} className={styles.item}>
              <Link href={parent.href} className={styles.parent}>
                {parent.label}
              </Link>
            </li>
          ))}
          <li className={styles.item}>
            <h1 className={styles.heading}>{current}</h1>
          </li>
        </ol>
      </nav>
      {aside}
    </div>
  );
}
