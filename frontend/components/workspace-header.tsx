import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/api/me";
import { LogoutButton } from "./logout-button";
import { SectionErrorBoundary } from "./section-error-boundary";
import { WorkspaceAccountMenu } from "./workspace-account-menu";
import styles from "./workspace-header.module.css";

// ワークスペースの各 page.tsx が描画する。site-header.tsx と同じく、layout に置くとトークンが無効になった後も作者名が残る。
// PC では左のサイドバーと右上の帯、スマホでは上の 2 段の帯になる。どちらも同じ要素を CSS だけで並べ替える。
// 本家のサイドバー・ナビの項目のうち、このプロジェクトに機能があるのはダッシュボードと小説だけなので、ほかは出さない。
//
// current: 今いるナビの項目。その項目のページそのものなら aria-current="page"、下の画面なら "true"
// pageName: 右上の帯の左に出す今の画面の名前
export type WorkspaceNavCurrent = { item: "dashboard" | "works"; isItemPage: boolean };

export function WorkspaceHeader({ current, pageName }: { current: WorkspaceNavCurrent; pageName: ReactNode }) {
  const ariaCurrent = (item: WorkspaceNavCurrent["item"]) =>
    current.item === item ? (current.isItemPage ? "page" : "true") : undefined;
  return (
    <header className={styles.header}>
      <div className={styles.sidebar} data-testid="workspace-sidebar">
        <Link href="/my" aria-label="ワークスペース" className={styles.logoLink}>
          <WorkspaceLogo className={styles.logo} />
        </Link>
        <Link href="/my" className={styles.title}>
          <WorkspaceLogo className={styles.titleLogo} />
          ワークスペース
        </Link>
        <nav aria-label="ワークスペース" className={styles.nav}>
          <ul role="list" className={styles.navList}>
            <li className={styles.dashboardItem}>
              <Link href="/my" aria-current={ariaCurrent("dashboard")} className={styles.navLink}>
                ダッシュボード
              </Link>
            </li>
            <li>
              <Link href="/my/works" aria-current={ariaCurrent("works")} className={styles.navLink}>
                <PenIcon />
                小説
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className={styles.bar} data-testid="workspace-bar">
        <span className={styles.pageName} data-testid="workspace-page-name">
          {pageName}
        </span>
        <SectionErrorBoundary message="ログイン状態を表示できませんでした">
          <Suspense fallback={null}>
            <WorkspaceAccount />
          </Suspense>
        </SectionErrorBoundary>
      </div>
    </header>
  );
}

// ゲストはページ側で /login へ移すので、ここでは何も出さない。
// PC は帯に並べ、スマホはアカウントのボタンで開くメニュー(workspace-account-menu.tsx)に入れる
async function WorkspaceAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <>
      <div className={styles.account}>
        <Link href="/" className={styles.accountLink}>
          トップ
        </Link>
        <span className={styles.userName} data-testid="header-user-name">
          {user.name}
        </span>
        <LogoutButton className={styles.accountLink} />
      </div>
      <WorkspaceAccountMenu userName={user.name} />
    </>
  );
}

// 本家のワークスペースのロゴと同じ正方形に収めた自作のダミー。PC は 30×30、スマホは 16×16
function WorkspaceLogo({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <rect className={styles.logoSquare} width="16" height="16" rx="1" />
      <path className={styles.logoMark} d="M5 4h6M5 8h6M5 12h4" strokeWidth="1.6" />
    </svg>
  );
}

// スマホのナビだけに出す
function PenIcon() {
  return (
    <svg className={styles.navIcon} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 17l1-4L13.5 3.5l3 3L7 16z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M11.5 5.5l3 3M3 17h14" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
