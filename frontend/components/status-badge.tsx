import type { ReactNode } from "react";
import styles from "./status-badge.module.css";

export type BadgeTone = "unpublished" | "draft" | "published";

// 本家のワークスペースの「未公開」「下書き」の札。一覧の行は 55×16、ダッシュボードの行は 80×20(スマホは 53×16)
export function StatusBadge({
  tone,
  size = "medium",
  children,
}: {
  tone: BadgeTone;
  size?: "medium" | "large";
  children: ReactNode;
}) {
  return <span className={`${styles.badge} ${styles[size]} ${styles[tone]}`}>{children}</span>;
}
