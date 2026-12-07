import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "./format-date";

describe("formatDate", () => {
  it("Asia/Tokyo の日付で「YYYY年M月D日」にする", () => {
    expect(formatDate("2026-10-09T03:00:00+00:00")).toBe("2026年10月9日");
  });

  it("UTC では前日でも、日本時間で日付が変わっていれば翌日になる", () => {
    expect(formatDate("2026-10-08T15:00:00+00:00")).toBe("2026年10月9日");
  });
});

describe("formatDateTime", () => {
  it("Asia/Tokyo の日時で「YYYY年M月D日 HH:mm」にする", () => {
    expect(formatDateTime("2026-11-17T13:10:00+00:00")).toBe("2026年11月17日 22:10");
  });

  it("時と分は 2 桁にそろえる", () => {
    expect(formatDateTime("2026-11-16T15:05:00+00:00")).toBe("2026年11月17日 00:05");
  });
});
