import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WorkspaceHeader } from "@/components/workspace-header";
import { listMyEpisodes } from "@/lib/api/my-episodes";
import { getMyWork } from "@/lib/api/my-works";
import { WorkManagement } from "./work-management";
import styles from "./page.module.css";

type Props = PageProps<"/my/works/[workId]">;

export default function WorkPage({ params }: Props) {
  return (
    <>
      <WorkspaceHeader
        current={{ item: "works", isItemPage: false }}
        pageName={
          <Suspense fallback={null}>
            <WorkTitle params={params} />
          </Suspense>
        }
      />
      <main className={styles.main}>
        <Suspense fallback={<p>読み込み中…</p>}>
          <WorkManagementSection params={params} />
        </Suspense>
      </main>
    </>
  );
}

// getMyWork は本文と同じ描画の中で 1 回にまとまる(lib/api/my-works.ts)。存在しない作品の 404 は本文が出す
async function WorkTitle({ params }: Pick<Props, "params">) {
  const { workId } = await params;
  const work = await getMyWork(workId);
  return work?.title ?? null;
}

async function WorkManagementSection({ params }: Pick<Props, "params">) {
  const { workId } = await params;
  const [work, episodes] = await Promise.all([getMyWork(workId), listMyEpisodes(workId)]);
  // 他人の作品も、存在しない作品と同じく 404 にする
  if (!work || !episodes) notFound();
  return <WorkManagement work={work} episodes={episodes} />;
}
