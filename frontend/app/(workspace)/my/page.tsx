import { Suspense } from "react";
import { WorkspaceHeader } from "@/components/workspace-header";
import { Dashboard } from "./dashboard";

// ページ全体がユーザーごとの表示なので、全体を Suspense の中で描画する
export default function DashboardPage() {
  return (
    <>
      <WorkspaceHeader current={{ item: "dashboard", isItemPage: true }} pageName="ダッシュボード" />
      <Suspense fallback={<p>読み込み中…</p>}>
        <Dashboard />
      </Suspense>
    </>
  );
}
