"use client";
import Link from "next/link";
import { useId } from "react";
import { LogoutButton } from "./logout-button";
import styles from "./workspace-account-menu.module.css";

// スマホのアカウントのボタンと、それで開くメニュー。開閉は popover 属性に任せる。
// クライアントの遷移の後も前のページが DOM に残る(cacheComponents の Activity)ので、id は useId で毎回別にする。
// サーバーの描画の useId はリクエストごとに同じ値になりうるので、Client Component にした
export function WorkspaceAccountMenu({ userName }: { userName: string }) {
  const menuId = useId();
  return (
    <>
      <button type="button" popoverTarget={menuId} aria-label="アカウントのメニュー" className={styles.menuButton}>
        <span className={styles.menuButtonName}>{userName}</span>
      </button>
      <div id={menuId} popover="auto" className={styles.menu} data-testid="workspace-account-menu">
        <Link href="/" className={styles.menuItem}>
          トップ
        </Link>
        <LogoutButton className={styles.menuItem} />
      </div>
    </>
  );
}
