import "server-only";
import { cache } from "react";
import { isUuid } from "@/lib/uuid";
import type { WorkInput } from "@/lib/work-form";
import { getMine, writeMine, type WriteResult } from "./my-request";
import type { components, operations } from "./schema";

type WorkResource = components["schemas"]["WorkResource"];

type EpisodeStatus = components["schemas"]["EpisodeStatus"];

type MyWorkEpisodeHeadline = { id: string; title: string; status: EpisodeStatus; updatedAt: string };

export type MyWorkSummary = {
  id: string;
  title: string;
  status: WorkResource["status"];
  published: boolean;
  publishedEpisodeCount: number;
  draftEpisodeCount: number;
  createdAt: string;
  // 作品の更新日時と、その作品の話の更新日時のうち最も新しいもの(ISO 8601)
  updatedAt: string;
  // 作品の管理の話の一覧と同じ順
  episodes: MyWorkEpisodeHeadline[];
};

export type MyWork = {
  id: string;
  title: string;
  catchphrase: string | null;
  introduction: string;
  genre: WorkResource["genre"];
  status: WorkResource["status"];
  ratingFlags: WorkResource["rating_flags"];
  tags: string[];
  publishedEpisodeCount: number;
  draftEpisodeCount: number;
  publishedCharacterCount: number;
  totalCharacterCount: number;
  updatedAt: string;
  publishedAt: string | null;
};

type WorkResponse = { data: WorkResource };
type MyWorkResponse = operations["myWorks.showWork"]["responses"][200]["content"]["application/json"];

export async function listMyWorks(): Promise<MyWorkSummary[]> {
  const body = await getMine<operations["myWorks.listWorks"]["responses"][200]["content"]["application/json"]>(
    "/my/works",
  );
  // 一覧は作品を指定しないので、403・404 は返らない
  if (!body) throw new Error("/my/works が 403 か 404 を返した");
  return body.data.map((work) => ({
    id: work.id,
    title: work.title,
    status: work.status,
    published: work.published_at !== null,
    publishedEpisodeCount: work.published_episode_count,
    draftEpisodeCount: work.draft_episode_count,
    createdAt: work.created_at,
    updatedAt: work.updated_at,
    episodes: work.episodes.map((episode) => ({
      id: episode.id,
      title: episode.title,
      status: episode.status,
      updatedAt: episode.updated_at,
    })),
  }));
}

// 作品の管理は右上の帯の作品名と本文の両方で呼ぶ。getCurrentUser と同じ理由で cache() で 1 回にまとめる
export const getMyWork = cache(async (workId: string): Promise<MyWork | null> => {
  if (!isUuid(workId)) return null;
  const body = await getMine<MyWorkResponse>(`/my/works/${workId}`);
  if (!body) return null;
  const { data } = body;
  return {
    id: data.id,
    title: data.title,
    catchphrase: data.catchphrase,
    introduction: data.introduction,
    genre: data.genre,
    status: data.status,
    ratingFlags: data.rating_flags,
    tags: data.tags,
    publishedEpisodeCount: data.published_episode_count,
    draftEpisodeCount: data.draft_episode_count,
    publishedCharacterCount: data.published_character_count,
    totalCharacterCount: data.total_character_count,
    updatedAt: data.updated_at,
    publishedAt: data.published_at,
  };
});

export async function createWork(input: WorkInput): Promise<WriteResult<{ id: string }>> {
  return writeMine("/my/works", { method: "POST", body: input }, ({ data }: WorkResponse) => ({ id: data.id }));
}

export async function updateWork(workId: string, input: WorkInput): Promise<WriteResult<void>> {
  return writeMine(`/my/works/${workId}`, { method: "PATCH", body: input }, () => undefined);
}
