import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WorkForm } from "@/components/work-form";
import { WorkspaceBreadcrumb } from "@/components/workspace-breadcrumb";
import { WorkspaceHeader } from "@/components/workspace-header";
import { getMyWork } from "@/lib/api/my-works";
import { updateWorkAction } from "./actions";
import styles from "./page.module.css";

type Props = PageProps<"/my/works/[workId]/edit">;

export default function WorkSettingsPage({ params }: Props) {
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
          <WorkSettings params={params} />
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

// 本家の「ツール」のタブ(作品データのダウンロード・全話を下書きに戻す・作品の削除)は T-0095 で足す
async function WorkSettings({ params }: Pick<Props, "params">) {
  const { workId } = await params;
  const work = await getMyWork(workId);
  // 他人の作品も、存在しない作品と同じく 404 にする
  if (!work) notFound();
  const workPath = `/my/works/${work.id}`;
  return (
    <>
      <WorkspaceBreadcrumb
        parents={[
          { label: "小説", href: "/my/works" },
          { label: work.title, href: workPath },
        ]}
        current="編集"
        aside={
          <div role="tablist" aria-label="作品の設定" className={styles.tabs}>
            <button type="button" role="tab" id="basic-tab" aria-selected="true" className={styles.tab}>
              基本設定とオプション
            </button>
          </div>
        }
      />
      <div role="tabpanel" aria-labelledby="basic-tab">
        <WorkForm action={updateWorkAction} submitLabel="変更を保存" cancelHref={workPath} work={work} />
      </div>
    </>
  );
}
