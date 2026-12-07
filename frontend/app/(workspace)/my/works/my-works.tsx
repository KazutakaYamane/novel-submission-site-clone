import Link from "next/link";
import { buttonClassName } from "@/components/button";
import { getCurrentUser } from "@/lib/api/me";
import { listMyWorks } from "@/lib/api/my-works";
import { redirectUnauthenticated } from "@/lib/auth";
import { formatDateTime } from "@/lib/format-date";
import { WorkListMenu } from "./work-list-menu";
import {
  WORK_LIST_FILTERS,
  WORK_LIST_SORTS,
  applyWorkListQuery,
  countByFilter,
  parseWorkListQuery,
  workListHref,
  type WorkListFilter,
  type WorkListSort,
} from "./work-list-query";
import { WorkRow } from "./work-row";
import styles from "./my-works.module.css";

const FILTER_LABELS: Record<WorkListFilter, string> = {
  all: "全ての小説",
  ongoing: "連載中",
  completed: "完結済",
  unpublished: "未公開",
};

const SORT_LABELS: Record<WorkListSort, string> = {
  updated_desc: "更新日が新しい順",
  updated_asc: "更新日が古い順",
  created_desc: "作成日が新しい順",
  created_asc: "作成日が古い順",
  title_asc: "タイトル順",
  title_desc: "タイトル順（降順）",
};

export async function MyWorks({ searchParams }: { searchParams: PageProps<"/my/works">["searchParams"] }) {
  // listMyWorks は 401 で自分でリダイレクトするので、ユーザーの確認を待たずに並べて呼ぶ
  const [user, works, params] = await Promise.all([getCurrentUser(), listMyWorks(), searchParams]);
  if (!user) return redirectUnauthenticated();
  const query = parseWorkListQuery(params);
  const counts = countByFilter(works);
  const shown = applyWorkListQuery(works, query);
  return (
    <main className={styles.main}>
      <div className={styles.headingRow}>
        <h1 className={styles.heading}>小説</h1>
        <p className={styles.count} data-testid="work-count">
          {works.length}
        </p>
      </div>
      <div className={styles.toolbar}>
        <div className={styles.menus}>
          <WorkListMenu
            name="絞り込み"
            options={WORK_LIST_FILTERS.map((filter) => ({
              label: FILTER_LABELS[filter],
              count: counts[filter],
              href: workListHref({ ...query, filter }),
              current: filter === query.filter,
            }))}
          />
          <WorkListMenu
            name="並び順"
            options={WORK_LIST_SORTS.map((sort) => ({
              label: SORT_LABELS[sort],
              href: workListHref({ ...query, sort }),
              current: sort === query.sort,
            }))}
          />
        </div>
        <Link href="/my/works/new" className={buttonClassName("primaryOnWide")}>
          新しい小説を作成
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className={styles.empty}>小説はありません</p>
      ) : (
        <ul role="list" className={styles.list}>
          {shown.map((work) => (
            <WorkRow
              key={work.id}
              work={{
                id: work.id,
                title: work.title,
                published: work.published,
                episodeCount: work.publishedEpisodeCount + work.draftEpisodeCount,
                episodes: work.episodes.map((episode) => ({
                  id: episode.id,
                  title: episode.title,
                  status: episode.status,
                  // 日時の書式はサーバーで決め、ブラウザのタイムゾーンで描き直さない
                  updatedLabel: formatDateTime(episode.updatedAt),
                })),
              }}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
