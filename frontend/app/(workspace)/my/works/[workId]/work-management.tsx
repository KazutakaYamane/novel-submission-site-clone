import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClassName } from "@/components/button";
import { CollapsibleBox } from "@/components/collapsible-box";
import { GearIcon } from "@/components/gear-icon";
import { StatusBadge } from "@/components/status-badge";
import { WorkspaceBreadcrumb } from "@/components/workspace-breadcrumb";
import type { MyEpisodeSummary } from "@/lib/api/my-episodes";
import type { MyWork } from "@/lib/api/my-works";
import { episodeStatusLabel } from "@/lib/episode-status";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { genreLabel } from "@/lib/work-attributes";
import styles from "./work-management.module.css";

// 本家の作品の管理。本家の「読者からの反応」の箱と章、話の選択は、このプロジェクトに機能が無いので出さない
export function WorkManagement({ work, episodes }: { work: MyWork; episodes: MyEpisodeSummary[] }) {
  const settingsPath = `/my/works/${work.id}/edit`;
  const newEpisodePath = `/my/works/${work.id}/episodes/new`;
  return (
    <>
      <WorkspaceBreadcrumb
        parents={[{ label: "小説", href: "/my/works" }]}
        current={work.title}
        aside={
          <Link href={settingsPath} aria-label="作品の設定" className={styles.gear}>
            <GearIcon className={styles.gearIcon} />
          </Link>
        }
      />
      <div className={styles.boxes}>
        <CollapsibleBox title="小説情報" variant="summary" className={styles.infoBox}>
          <WorkInfo work={work} />
        </CollapsibleBox>
        <CollapsibleBox
          title="小説設定"
          variant="summary"
          className={styles.settingsBox}
          aside={
            <Link href={settingsPath} className={styles.editLink}>
              編集
            </Link>
          }
        >
          <dl className={styles.settings}>
            <SettingRow label="キャッチコピー" value={work.catchphrase} addHref={settingsPath} />
            <SettingRow label="紹介文" value={work.introduction} addHref={settingsPath} multiline />
            <SettingRow label="ジャンル" value={genreLabel(work.genre)} addHref={settingsPath} />
            <SettingRow label="タグ" value={work.tags.join("、")} addHref={settingsPath} />
          </dl>
        </CollapsibleBox>
      </div>
      <section aria-labelledby="episodes-heading" className={styles.episodes}>
        <div className={styles.episodesHeader}>
          <h2 id="episodes-heading" className={styles.episodesHeading}>
            章とエピソード
          </h2>
          <Link href={newEpisodePath} className={buttonClassName("primary")}>
            {episodes.length === 0 ? "エピソードを執筆" : "次のエピソードを執筆"}
          </Link>
        </div>
        <ol role="list" className={styles.list}>
          {episodes.map((episode) => {
            const episodePath = `/my/works/${work.id}/episodes/${episode.id}`;
            return (
              <li key={episode.id} data-testid="episode" className={styles.row}>
                <StatusBadge tone={episode.status === "published" ? "published" : "draft"} size="episode">
                  {episodeStatusLabel(episode.status)}
                </StatusBadge>
                <Link href={episodePath} className={styles.title}>
                  {episode.title}
                </Link>
                <Link href={episodePath} aria-label={`${episode.title}を編集`} className={styles.edit}>
                  編集
                </Link>
                <span className={styles.characterCount}>{episode.characterCount}文字</span>
                <span className={styles.updated}>
                  <time dateTime={episode.updatedAt}>{formatDateTime(episode.updatedAt)}</time> 最終更新
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

// 本家: 文字数は公開した話の分。下書きだけの作品で「下書き含む 26文字」のとき、上の文字数は 0
function WorkInfo({ work }: { work: MyWork }) {
  const published = work.publishedAt !== null;
  return (
    <>
      <p className={styles.infoRow}>
        <StatusBadge tone={published ? "published" : "unpublished"} size="info">
          {published ? "公開中" : "未公開"}
        </StatusBadge>
        <span>{work.publishedEpisodeCount + work.draftEpisodeCount}話</span>
      </p>
      <div className={styles.infoRow}>
        <p>
          <span className={styles.characterTotal} data-testid="published-character-count">
            {work.publishedCharacterCount}
          </span>
          <span className={styles.infoLabel}>文字</span>
        </p>
        <p className={styles.infoLabel}>下書き含む {work.totalCharacterCount}文字</p>
      </div>
      <dl className={styles.infoDates}>
        <dt className={styles.infoLabel}>最終更新日</dt>
        <dd className={styles.infoDate}>
          <time dateTime={work.updatedAt}>{formatDateTime(work.updatedAt)}</time>
        </dd>
        <dt className={styles.infoLabel}>公開日</dt>
        <dd className={styles.infoDate}>
          {work.publishedAt ? (
            <time dateTime={work.publishedAt}>{formatDate(work.publishedAt)}</time>
          ) : (
            <em className={styles.undecided}>未定</em>
          )}
        </dd>
      </dl>
    </>
  );
}

// 本家: 空の項目は作品の設定への「追加」のリンクにする
function SettingRow({
  label,
  value,
  addHref,
  multiline = false,
}: {
  label: string;
  value: string | null;
  addHref: string;
  multiline?: boolean;
}) {
  let content: ReactNode = (
    <Link href={addHref} className={styles.add}>
      追加
    </Link>
  );
  if (value) content = <span className={multiline ? styles.multiline : undefined}>{value}</span>;
  return (
    <div className={styles.settingRow}>
      <dt className={styles.settingLabel}>{label}</dt>
      <dd className={styles.settingValue}>{content}</dd>
    </div>
  );
}
