// サーバーのタイムゾーンは UTC なので、読者向けの日付は日本時間に固定する
const DATE_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
});

export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}

const TIME_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// 本家のワークスペースの「2026年11月17日 22:10」
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${DATE_FORMAT.format(date)} ${TIME_FORMAT.format(date)}`;
}
