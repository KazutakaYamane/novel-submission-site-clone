import type { ReactNode } from "react";
import styles from "./status-badge.module.css";

export type BadgeTone = "unpublished" | "draft" | "published";

// 本家のワークスペースの「未公開」「下書き」の札。大きさは画面ごとに違う:
// dashboard: ダッシュボードの行 80×20(スマホは 53×16)。work: 作品の一覧の行 80×20(スマホは 55×16)。
// episode: 話の行 55×16・10px。info: 作品の管理の「小説情報」、文字に合わせた幅・高さ 20
type Size = "dashboard" | "work" | "episode" | "info";

export function StatusBadge({ tone, size, children }: { tone: BadgeTone; size: Size; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[size]} ${styles[tone]}`}>{children}</span>;
}
