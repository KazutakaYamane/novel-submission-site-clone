import { describe, expect, it } from "vitest";
import type { MyWorkSummary } from "@/lib/api/my-works";
import { applyWorkListQuery, countByFilter, parseWorkListQuery, workListHref } from "./work-list-query";

function work(overrides: Partial<MyWorkSummary> & Pick<MyWorkSummary, "id">): MyWorkSummary {
  return {
    title: overrides.id,
    status: "ongoing",
    published: false,
    publishedEpisodeCount: 0,
    draftEpisodeCount: 0,
    createdAt: "2026-10-01T00:00:00+00:00",
    updatedAt: "2026-10-01T00:00:00+00:00",
    episodes: [],
    ...overrides,
  };
}

const works = [
  work({
    id: "a",
    title: "いろは",
    status: "ongoing",
    // 全話を非公開に戻した作品。公開日が残るので、札は「公開中」のまま
    published: true,
    publishedEpisodeCount: 0,
    createdAt: "2026-10-02T00:00:00+00:00",
    updatedAt: "2026-10-05T00:00:00+00:00",
  }),
  work({
    id: "b",
    title: "あいう",
    status: "completed",
    published: true,
    publishedEpisodeCount: 2,
    createdAt: "2026-10-03T00:00:00+00:00",
    updatedAt: "2026-10-04T00:00:00+00:00",
  }),
  work({
    id: "c",
    title: "かきく",
    status: "ongoing",
    publishedEpisodeCount: 0,
    draftEpisodeCount: 1,
    createdAt: "2026-10-01T00:00:00+00:00",
    updatedAt: "2026-10-06T00:00:00+00:00",
  }),
];

const ids = (list: MyWorkSummary[]) => list.map((w) => w.id);

describe("parseWorkListQuery", () => {
  it("クエリが無ければ、全ての小説を更新日が新しい順に並べる", () => {
    expect(parseWorkListQuery({})).toEqual({ filter: "all", sort: "updated_desc" });
  });

  it("知らない値や配列は既定の値にする", () => {
    expect(parseWorkListQuery({ filter: "deleted", sort: ["title_asc", "title_desc"] })).toEqual({
      filter: "all",
      sort: "updated_desc",
    });
  });

  it("クエリの絞り込みと並び順を読む", () => {
    expect(parseWorkListQuery({ filter: "unpublished", sort: "title_desc" })).toEqual({
      filter: "unpublished",
      sort: "title_desc",
    });
  });
});

describe("applyWorkListQuery", () => {
  it.each([
    ["all", ["c", "a", "b"]],
    ["ongoing", ["c", "a"]],
    ["completed", ["b"]],
    // 札が「未公開」の作品(一度も公開していない作品)
    ["unpublished", ["c"]],
  ] as const)("%s で絞り込む", (filter, expected) => {
    expect(ids(applyWorkListQuery(works, { filter, sort: "updated_desc" }))).toEqual(expected);
  });

  it.each([
    ["updated_desc", ["c", "a", "b"]],
    ["updated_asc", ["b", "a", "c"]],
    ["created_desc", ["b", "a", "c"]],
    ["created_asc", ["c", "a", "b"]],
    ["title_asc", ["b", "a", "c"]],
    ["title_desc", ["c", "a", "b"]],
  ] as const)("%s で並べ替える", (sort, expected) => {
    expect(ids(applyWorkListQuery(works, { filter: "all", sort }))).toEqual(expected);
  });

  it("元の配列を並べ替えない", () => {
    applyWorkListQuery(works, { filter: "all", sort: "title_asc" });
    expect(ids(works)).toEqual(["a", "b", "c"]);
  });
});

describe("countByFilter", () => {
  it("絞り込みごとの件数を数える", () => {
    expect(countByFilter(works)).toEqual({ all: 3, ongoing: 2, completed: 1, unpublished: 1 });
  });
});

describe("workListHref", () => {
  it("既定の値はクエリに入れない", () => {
    expect(workListHref({ filter: "all", sort: "updated_desc" })).toBe("/my/works");
  });

  it("既定でない値をクエリに入れる", () => {
    expect(workListHref({ filter: "completed", sort: "title_asc" })).toBe("/my/works?filter=completed&sort=title_asc");
    expect(workListHref({ filter: "all", sort: "created_asc" })).toBe("/my/works?sort=created_asc");
  });
});
