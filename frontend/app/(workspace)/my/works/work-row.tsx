"use client";
import Link from "next/link";
import { useId, useSyncExternalStore } from "react";
import { GearIcon } from "@/components/gear-icon";
import { StatusBadge } from "@/components/status-badge";
import type { components } from "@/lib/api/schema";
import { episodeStatusLabel } from "@/lib/episode-status";
import styles from "./work-row.module.css";

type WorkRowEpisode = {
  id: string;
  title: string;
  status: components["schemas"]["EpisodeStatus"];
  updatedLabel: string;
};

type WorkRowWork = {
  id: string;
  title: string;
  published: boolean;
  episodeCount: number;
  episodes: WorkRowEpisode[];
};

// 本家の作品の一覧の行。「⌄」で開くと、その作品の話の一覧が出る。開いた行はブラウザ(localStorage)に残る
export function WorkRow({ work }: { work: WorkRowWork }) {
  const open = useOpenWorkIds().includes(work.id);
  const panelId = useId();
  const editPath = `/my/works/${work.id}`;
  const newEpisodePath = `${editPath}/episodes/new`;
  return (
    <li data-testid="my-work" className={open ? styles.rowOpen : styles.row}>
      <Link href={editPath} className={styles.badgeColumn}>
        <StatusBadge tone={work.published ? "published" : "unpublished"} size="work">
          {work.published ? "公開中" : "未公開"}
        </StatusBadge>
        <span className={styles.episodeCount}>{work.episodeCount}話</span>
      </Link>
      <button
        type="button"
        aria-label={`${work.title}のエピソードを表示`}
        aria-expanded={open}
        aria-controls={panelId}
        className={styles.toggle}
        onClick={() => toggleOpenWorkId(work.id)}
      >
        <svg className={open ? styles.chevronOpen : styles.chevron} viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      <Link href={editPath} className={styles.title}>
        {work.title}
      </Link>
      <div className={styles.actions}>
        <Link href={newEpisodePath} aria-label={`${work.title}のエピソードを書く`} className={styles.action}>
          <PencilIcon />
        </Link>
        <Link href={`${editPath}/edit`} aria-label={`${work.title}の作品の設定`} className={styles.action}>
          <GearIcon className={styles.icon} />
        </Link>
      </div>
      <div id={panelId} hidden={!open} className={styles.panel}>
        {work.episodes.length === 0 ? (
          <p className={styles.empty}>
            <em>まだエピソードはありません</em>{" "}
            <Link href={newEpisodePath} className={styles.create}>
              作成
            </Link>
          </p>
        ) : (
          <ul role="list" aria-label="エピソード" className={styles.episodes}>
            {work.episodes.map((episode) => (
              <li key={episode.id}>
                <Link href={`${editPath}/episodes/${episode.id}`} className={styles.episode}>
                  <StatusBadge tone={episode.status === "published" ? "published" : "draft"} size="episode">
                    {episodeStatusLabel(episode.status)}
                  </StatusBadge>
                  <span className={styles.episodeTitle}>{episode.title}</span>
                  <span className={styles.episodeUpdated}>{episode.updatedLabel}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

const OPEN_WORKS_KEY = "workspace.works.open";
// 同じタブの中の書き込みでは storage イベントが起きないので、自分で知らせる
const OPEN_WORKS_EVENT = "workspace-works-open-change";
const NONE_OPEN = "[]";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(OPEN_WORKS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(OPEN_WORKS_EVENT, onChange);
  };
}

// サーバーとハイドレーションの描画では閉じておき、ハイドレーションの後に保存した状態で開く
function useOpenWorkIds(): string[] {
  const stored = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(OPEN_WORKS_KEY) ?? NONE_OPEN,
    () => NONE_OPEN,
  );
  return parseIds(stored);
}

function toggleOpenWorkId(workId: string) {
  const ids = parseIds(window.localStorage.getItem(OPEN_WORKS_KEY) ?? NONE_OPEN);
  const next = ids.includes(workId) ? ids.filter((id) => id !== workId) : [...ids, workId];
  window.localStorage.setItem(OPEN_WORKS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(OPEN_WORKS_EVENT));
}

// 手で書き換えられた値や古い形式でも一覧を描けるよう、文字列の配列でなければ何も開いていないものとする
function parseIds(stored: string): string[] {
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function PencilIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 13.5l.8-3.2L11 2.6l2.4 2.4-7.7 7.7z" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M9.4 4.2l2.4 2.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
