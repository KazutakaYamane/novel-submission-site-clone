import type { MyWorkSummary } from "@/lib/api/my-works";

// 自分の作品の一覧(全件)を Next.js で絞り込み・並べ替える。作品が増えて重くなったら API のクエリに移す
export const WORK_LIST_FILTERS = ["all", "ongoing", "completed", "unpublished"] as const;
export const WORK_LIST_SORTS = [
  "updated_desc",
  "updated_asc",
  "created_desc",
  "created_asc",
  "title_asc",
  "title_desc",
] as const;

export type WorkListFilter = (typeof WORK_LIST_FILTERS)[number];
export type WorkListSort = (typeof WORK_LIST_SORTS)[number];
export type WorkListQuery = { filter: WorkListFilter; sort: WorkListSort };

const DEFAULT_QUERY: WorkListQuery = { filter: "all", sort: "updated_desc" };

export function parseWorkListQuery(params: Record<string, string | string[] | undefined>): WorkListQuery {
  return {
    filter: pick(WORK_LIST_FILTERS, params.filter) ?? DEFAULT_QUERY.filter,
    sort: pick(WORK_LIST_SORTS, params.sort) ?? DEFAULT_QUERY.sort,
  };
}

function pick<T extends string>(values: readonly T[], value: string | string[] | undefined): T | undefined {
  return values.find((candidate) => candidate === value);
}

// 「未公開」は行の札と同じく、一度も公開していない作品。作品の status(連載中・完結済)とは別の軸
const MATCHES: Record<WorkListFilter, (work: MyWorkSummary) => boolean> = {
  all: () => true,
  ongoing: (work) => work.status === "ongoing",
  completed: (work) => work.status === "completed",
  unpublished: (work) => !work.published,
};

const titleCollator = new Intl.Collator("ja");

// 日時は ISO 8601 の UTC オフセットが揃っている前提で、文字列のまま比べる
const COMPARES: Record<WorkListSort, (a: MyWorkSummary, b: MyWorkSummary) => number> = {
  updated_desc: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  updated_asc: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  created_desc: (a, b) => b.createdAt.localeCompare(a.createdAt),
  created_asc: (a, b) => a.createdAt.localeCompare(b.createdAt),
  title_asc: (a, b) => titleCollator.compare(a.title, b.title),
  title_desc: (a, b) => titleCollator.compare(b.title, a.title),
};

export function applyWorkListQuery(works: MyWorkSummary[], query: WorkListQuery): MyWorkSummary[] {
  return works.filter(MATCHES[query.filter]).toSorted(COMPARES[query.sort]);
}

export function countByFilter(works: MyWorkSummary[]): Record<WorkListFilter, number> {
  return Object.fromEntries(
    WORK_LIST_FILTERS.map((filter) => [filter, works.filter(MATCHES[filter]).length]),
  ) as Record<WorkListFilter, number>;
}

export function workListHref(query: WorkListQuery): string {
  const params = new URLSearchParams();
  if (query.filter !== DEFAULT_QUERY.filter) params.set("filter", query.filter);
  if (query.sort !== DEFAULT_QUERY.sort) params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/my/works?${search}` : "/my/works";
}
