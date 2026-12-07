import { Suspense } from "react";
import { WorkForm } from "@/components/work-form";
import { WorkspaceBreadcrumb } from "@/components/workspace-breadcrumb";
import { WorkspaceHeader } from "@/components/workspace-header";
import { getCurrentUser } from "@/lib/api/me";
import { redirectUnauthenticated } from "@/lib/auth";
import { createWorkAction } from "./actions";
import styles from "./page.module.css";

export default function NewWorkPage() {
  return (
    <>
      <WorkspaceHeader current={{ item: "works", isItemPage: false }} pageName="新しい小説を作成" />
      <main className={styles.main}>
        <WorkspaceBreadcrumb parents={[{ label: "小説", href: "/my/works" }]} current="新しい小説を作成" />
        <Suspense fallback={<p>読み込み中…</p>}>
          <NewWork />
        </Suspense>
      </main>
    </>
  );
}

// ゲストにフォームを見せないためだけに確かめる。作成の可否は Laravel が決める
async function NewWork() {
  if (!(await getCurrentUser())) return redirectUnauthenticated();
  return <WorkForm action={createWorkAction} submitLabel="作品を作る" cancelHref="/my/works" />;
}
