import type { ComponentProps } from "react";
import styles from "./button.module.css";

// primaryOnWide: 本家の作品の一覧の「新しい小説を作成」。PC は塗り、スマホは灰色
type Variant = "primary" | "secondary" | "primaryOnWide";
type Size = "medium" | "large";

// リンクをボタンの見た目にするときにも使う
export function buttonClassName(variant: Variant, size: Size = "medium"): string {
  return `${styles.button} ${styles[size]} ${styles[variant]}`;
}

export function Button({
  variant,
  size,
  ...props
}: Omit<ComponentProps<"button">, "className"> & { variant: Variant; size?: Size }) {
  return <button className={buttonClassName(variant, size)} {...props} />;
}
