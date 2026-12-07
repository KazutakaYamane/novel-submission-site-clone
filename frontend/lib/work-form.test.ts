import { describe, expect, it } from "vitest";
import {
  characterLength,
  parseWorkForm,
  remainingCatchphraseLength,
  splitTags,
  workSubmitBlocker,
} from "./work-form";

describe("splitTags", () => {
  it("読点・カンマ・改行で分ける", () => {
    expect(splitTags("宇宙、群像劇,SF，ハードSF\n冒険\r\n友情")).toEqual(["宇宙", "群像劇", "SF", "ハードSF", "冒険", "友情"]);
  });

  it("各要素の前後の空白を除き、空の要素を除く", () => {
    expect(splitTags(" 宇宙 、、 ,\n\n群像劇　")).toEqual(["宇宙", "群像劇"]);
  });

  it("空文字なら空の配列を返す", () => {
    expect(splitTags("")).toEqual([]);
  });
});

function form(fields: Record<string, string | string[] | Blob>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const value of Array.isArray(v) ? v : [v]) f.append(k, value);
  }
  return f;
}

const valid = {
  title: "星を継ぐ者たち",
  catchphrase: "最後の星が消える夜に",
  introduction: "あらすじの本文",
  genre: "sf",
  status: "ongoing",
  rating_flags: ["violence", "cruelty"],
  tags: "宇宙、群像劇",
};

describe("parseWorkForm", () => {
  it("Laravel に送る形にする", () => {
    expect(parseWorkForm(form(valid))).toEqual({
      ok: true,
      input: {
        title: "星を継ぐ者たち",
        catchphrase: "最後の星が消える夜に",
        introduction: "あらすじの本文",
        genre: "sf",
        status: "ongoing",
        rating_flags: ["violence", "cruelty"],
        tags: ["宇宙", "群像劇"],
      },
    });
  });

  it("セルフレイティングとタグが無ければ空の配列にする(更新では全部外す意味になる)", () => {
    const withoutFlags = Object.fromEntries(Object.entries(valid).filter(([k]) => k !== "rating_flags"));
    expect(parseWorkForm(form({ ...withoutFlags, tags: "" }))).toMatchObject({
      ok: true,
      input: { rating_flags: [], tags: [] },
    });
  });

  it("ジャンルが空なら送らず、Laravel の 422 に任せる", () => {
    const parsed = parseWorkForm(form({ ...valid, genre: "" }));
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.input).not.toHaveProperty("genre");
  });

  it("ジャンルを選んでいない(ラジオボタンの値が届かない)なら送らず、Laravel の 422 に任せる", () => {
    const withoutGenre = Object.fromEntries(Object.entries(valid).filter(([k]) => k !== "genre"));
    const parsed = parseWorkForm(form(withoutGenre));
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.input).not.toHaveProperty("genre");
  });

  it("空のタイトル・あらすじはそのまま送り、Laravel の 422 に任せる", () => {
    expect(parseWorkForm(form({ ...valid, title: "", introduction: "" }))).toMatchObject({
      ok: true,
      input: { title: "", introduction: "" },
    });
  });

  // 貼り付けで届きうる長さなので、どの欄が原因かを入力欄の下に出す
  it.each([
    ["title", { ...valid, title: "あ".repeat(1001) }],
    ["catchphrase", { ...valid, catchphrase: "あ".repeat(1001) }],
    ["introduction", { ...valid, introduction: "あ".repeat(100_001) }],
    ["tags", { ...valid, tags: "あ".repeat(1001) }],
  ])("%s が長すぎるなら、その欄のエラーを返す", (field, fields) => {
    expect(parseWorkForm(form(fields))).toEqual({
      ok: false,
      state: { status: "error", fieldErrors: { [field]: ["入力が長すぎます"] } },
    });
  });

  it("長すぎる欄が複数あれば、それぞれの欄のエラーを返す", () => {
    expect(parseWorkForm(form({ ...valid, title: "あ".repeat(1001), tags: "あ".repeat(1001) }))).toEqual({
      ok: false,
      state: {
        status: "error",
        fieldErrors: { title: ["入力が長すぎます"], tags: ["入力が長すぎます"] },
      },
    });
  });

  it.each([
    ["title が無い", { ...valid, title: undefined }],
    ["title がファイル", { ...valid, title: new Blob(["x"]) }],
    ["genre が enum に無い", { ...valid, genre: "poem" }],
    ["status が enum に無い", { ...valid, status: "paused" }],
    ["status が無い", { ...valid, status: undefined }],
    ["rating_flags に enum に無い値がある", { ...valid, rating_flags: ["violence", "gore"] }],
  ])("%s なら「不正なリクエストです」を返す", (_, fields) => {
    const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Record<
      string,
      string | string[] | Blob
    >;
    expect(parseWorkForm(form(defined))).toEqual({
      ok: false,
      state: { status: "error", message: "不正なリクエストです" },
    });
  });
});

describe("workSubmitBlocker", () => {
  it("タイトルとジャンルがあれば null を返す", () => {
    expect(workSubmitBlocker({ title: "星を継ぐ者たち", genre: "sf" })).toBeNull();
  });

  it("どちらも無ければ、本家と同じ文言を返す", () => {
    expect(workSubmitBlocker({ title: "", genre: "" })).toBe("小説タイトルの入力とジャンルの選択が必要です");
  });

  it("空白だけのタイトルは、入力していないものとして扱う", () => {
    expect(workSubmitBlocker({ title: " 　", genre: "sf" })).toBe("小説タイトルの入力が必要です");
  });

  it("ジャンルだけが無ければ、ジャンルの選択を求める", () => {
    expect(workSubmitBlocker({ title: "星を継ぐ者たち", genre: "" })).toBe("ジャンルの選択が必要です");
  });
});

describe("remainingCatchphraseLength", () => {
  it("35 文字から入力した文字数を引く", () => {
    expect(remainingCatchphraseLength("最後の星が消える夜に")).toBe(25);
  });

  it("上限を超えるとマイナスになる", () => {
    expect(remainingCatchphraseLength("あ".repeat(38))).toBe(-3);
  });

  it("サロゲートペアの文字は、Laravel と同じく 1 文字と数える", () => {
    expect(remainingCatchphraseLength("𠮷".repeat(35))).toBe(0);
  });
});

describe("characterLength", () => {
  it("サロゲートペアの文字を 1 文字と数える", () => {
    expect(characterLength("𠮷野家")).toBe(3);
  });
});
