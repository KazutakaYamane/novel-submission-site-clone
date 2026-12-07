"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { createEpisode, publishEpisode, unpublishEpisode, updateEpisode } from "@/lib/api/my-episodes";
import { failedActionState } from "@/lib/api/my-request";
import { isUuid } from "@/lib/uuid";

// 上限は Laravel より緩くし、極端に大きい値を Laravel へ送らないためだけに置く。
// 本文は Laravel がバイト数で数える(episode_body_max_bytes)。文字数はバイト数以下なので、これを超える本文は必ず 422 になる
const MAX_TITLE_LENGTH = 1000;
const MAX_BODY_LENGTH = 6_990_474;

const INVALID: ActionState = { status: "error", message: "不正なリクエストです" };

// 「公開」は保存してから公開する。保存していない編集が、古い本文のまま公開されないように
export async function saveEpisodeAction(_: ActionState, form: FormData): Promise<ActionState> {
  const ids = episodeIds(form);
  const input = episodeInput(form);
  if (!ids || !input) return INVALID;

  const saved = await updateEpisode(ids.workId, ids.episodeId, input.content);
  if (!saved.ok) return failedActionState(saved);
  // 公開に失敗しても保存は済んでいるので、保存した内容で描き直す
  refresh();
  if (input.intent === "save") return { status: "ok" };

  const published = await publishEpisode(ids.workId, ids.episodeId);
  if (!published.ok) return failedActionState(published);
  return { status: "ok" };
}

// 新しい話の画面は開いただけでは話を作らず、最初の保存で作る
export async function createEpisodeAction(_: ActionState, form: FormData): Promise<ActionState> {
  const workId = form.get("workId");
  const input = episodeInput(form);
  if (typeof workId !== "string" || !isUuid(workId) || !input) return INVALID;

  const created = await createEpisode(workId, input.content);
  if (!created.ok) return failedActionState(created);
  const editPath = `/my/works/${workId}/episodes/${created.data.id}`;
  if (input.intent === "save") redirect(editPath);
  // 公開に失敗しても話はできている。新しい話の画面に残ると、もう一度押したときに同じ話をもう 1 つ作るので、
  // 作った話の編集へ移り、公開できなかったことはクエリで伝える
  const published = await publishEpisode(workId, created.data.id);
  redirect(published.ok ? editPath : `${editPath}?publish=failed`);
}

export async function unpublishEpisodeAction(_: ActionState, form: FormData): Promise<ActionState> {
  const ids = episodeIds(form);
  if (!ids) return INVALID;

  const result = await unpublishEpisode(ids.workId, ids.episodeId);
  if (!result.ok) return failedActionState(result);
  refresh();
  return { status: "ok" };
}

function episodeIds(form: FormData): { workId: string; episodeId: string } | null {
  const workId = form.get("workId");
  const episodeId = form.get("episodeId");
  if (typeof workId !== "string" || !isUuid(workId) || typeof episodeId !== "string" || !isUuid(episodeId)) return null;
  return { workId, episodeId };
}

function episodeInput(form: FormData): { content: { title: string; body: string }; intent: "save" | "publish" } | null {
  const title = form.get("title");
  const body = form.get("body");
  const intent = form.get("intent");
  if (typeof title !== "string" || title.length > MAX_TITLE_LENGTH) return null;
  if (typeof body !== "string" || body.length > MAX_BODY_LENGTH) return null;
  if (intent !== "save" && intent !== "publish") return null;
  return { content: { title, body }, intent };
}
