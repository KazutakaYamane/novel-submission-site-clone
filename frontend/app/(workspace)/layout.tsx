import styles from "./layout.module.css";

// サイドバーと右上の帯(workspace-header.tsx)は固定なので、中身をその分だけずらす。帯そのものは各 page.tsx が描画する
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return <div className={styles.frame}>{children}</div>;
}
