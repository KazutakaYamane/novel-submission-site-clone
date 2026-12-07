"use server";
import { refresh } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { failedActionState } from "@/lib/api/my-request";
import { updateWork } from "@/lib/api/my-works";
import { isUuid } from "@/lib/uuid";
import { parseWorkForm } from "@/lib/work-form";

// 誰でも任意の引数で呼べる前提で、形だけ検証する。所有者の確認は Laravel がする
export async function updateWorkAction(_: ActionState, form: FormData): Promise<ActionState> {
  const workId = form.get("workId");
  if (typeof workId !== "string" || !isUuid(workId)) return { status: "error", message: "不正なリクエストです" };
  const parsed = parseWorkForm(form);
  if (!parsed.ok) return parsed.state;

  const result = await updateWork(workId, parsed.input);
  if (!result.ok) return failedActionState(result);
  refresh();
  return { status: "ok" };
}

