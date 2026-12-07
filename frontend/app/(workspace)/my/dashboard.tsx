import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { getCurrentUser } from "@/lib/api/me";
import { listMyWorks } from "@/lib/api/my-works";
import { redirectUnauthenticated } from "@/lib/auth";
import { formatDate } from "@/lib/format-date";
import { CollapsibleBox } from "@/components/collapsible-box";
import styles from "./dashboard.module.css";

// 本家で何件まで出すかは採れていない(作業用のアカウントの作品が 1 つだった)
const RECENT_WORKS_LIMIT = 5;

export async function Dashboard() {
  // listMyWorks は 401 で自分でリダイレクトするので、ユーザーの確認を待たずに並べて呼ぶ
  const [user, works] = await Promise.all([getCurrentUser(), listMyWorks()]);
  if (!user) return redirectUnauthenticated();
  // API が更新日時の新しい順で返す
  const recentWorks = works.slice(0, RECENT_WORKS_LIMIT);
  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{user.name}さんのダッシュボード</h1>
      <CollapsibleBox title="最近更新した小説">
        {recentWorks.length === 0 ? (
          <p className={styles.empty}>まだ小説はありません</p>
        ) : (
          <ul role="list" className={styles.list}>
            {recentWorks.map((work) => (
              <li key={work.id} data-testid="recent-work">
                <Link href={`/my/works/${work.id}`} className={styles.row}>
                  <span className={styles.badgeColumn}>
                    <StatusBadge tone={work.published ? "published" : "unpublished"} size="dashboard">
                      {work.published ? "公開中" : "未公開"}
                    </StatusBadge>
                    <span className={styles.episodeCount}>
                      {work.publishedEpisodeCount + work.draftEpisodeCount}話
                    </span>
                  </span>
                  <span className={styles.body}>
                    <span className={styles.title}>{work.title}</span>
                    <span className={styles.updated}>
                      <time dateTime={work.updatedAt}>{formatDate(work.updatedAt)}</time>更新
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.footer}>
          <Link href="/my/works" className={styles.all}>
            すべての小説を見る
          </Link>
        </div>
      </CollapsibleBox>
    </main>
  );
}
