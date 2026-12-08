"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/button";
import { FieldErrors } from "@/components/field-errors";
import { Form } from "@/components/form";
import { FormMessage } from "@/components/form-message";
import { VisuallyHidden } from "@/components/visually-hidden";
import type { ActionState } from "@/lib/action-state";
import type { MyEpisode } from "@/lib/api/my-episodes";
import { episodeStatusLabel } from "@/lib/episode-status";
import { createEpisodeAction, saveEpisodeAction, unpublishEpisodeAction } from "./actions";
import styles from "./episode-editor.module.css";

// 話の編集(episode あり)と新しい話(episode が null)の画面。新しい話は最初の「保存」で作り、作った話の編集へ移る。
// position: 本文の列の「N話目」。新しい話では、今ある話の数 + 1
export function EpisodeEditor({
  workId,
  workTitle,
  position,
  episode,
  publishFailed = false,
}: {
  workId: string;
  workTitle: string;
  position: number;
  episode: MyEpisode | null;
  publishFailed?: boolean;
}) {
  // 新しい話の画面と話の編集は別のページなので、1 つの描画の中で episode の有無が変わることはない
  const [state, action, pending] = useActionState(episode ? saveEpisodeAction : createEpisodeAction, {
    status: "idle",
  });
  const [unpublishState, unpublish, unpublishing] = useActionState(unpublishEpisodeAction, { status: "idle" });
  // 2 つの action の状態はそれぞれ残り続けるので、直前の操作の結果だけを出す。入力を始めたら消し、保存済みと誤解させない
  const [lastOperation, setLastOperation] = useState<Operation | null>(null);
  const [showPublishFailed, setShowPublishFailed] = useState(publishFailed);
  const [title, setTitle] = useState(episode?.title ?? "");
  const [body, setBody] = useState(episode?.body ?? "");
  const published = episode?.status === "published";
  const busy = pending || unpublishing;
  // 本家と同じく、まだ保存していない話は題名も本文も空のあいだ保存できない。保存済みの話は変更が無くても保存・公開できる
  const blank = episode === null && title === "" && body === "";
  // 本家と同じく操作のボタンを上の帯にまとめるので、3 つのボタンを 1 つのフォームに入れ、押したボタンの intent で action を選ぶ。
  // 非公開に戻す action は workId・episodeId だけを読むので、最大で数 MB になる本文は送らない
  const submit = (form: FormData) => {
    setShowPublishFailed(false);
    const intent = form.get("intent");
    if (intent === "unpublish" && episode) {
      setLastOperation("unpublish");
      const ids = new FormData();
      ids.set("workId", workId);
      ids.set("episodeId", episode.id);
      unpublish(ids);
      return;
    }
    setLastOperation(intent === "publish" ? "publish" : "save");
    action(form);
  };
  return (
    <Form
      action={submit}
      onInput={() => {
        setLastOperation(null);
        setShowPublishFailed(false);
      }}
      noValidate
    >
      <input type="hidden" name="workId" value={workId} />
      {episode && <input type="hidden" name="episodeId" value={episode.id} />}
      <div className={styles.bar} data-testid="editor-bar">
        <Link href={`/my/works/${workId}`} aria-label="作品の管理に戻る" className={styles.close}>
          <CloseIcon />
        </Link>
        <p className={styles.barTitle}>{episode ? `${episode.title}を編集` : "新しいエピソードを作成"}</p>
        {/* 題名の欄で Enter を押すと先頭のボタンで送信されるので、保存を先頭に置く */}
        <div className={styles.actions}>
          <span className={styles.saveSlot}>
            <Button variant="secondary" name="intent" value="save" disabled={busy || blank}>
              保存
            </Button>
          </span>
          {published ? (
            <Button variant="secondary" name="intent" value="unpublish" disabled={busy}>
              非公開に戻す
            </Button>
          ) : (
            <span className={styles.publishSlot}>
              <Button variant="primary" name="intent" value="publish" disabled={busy || blank}>
                公開
              </Button>
            </span>
          )}
        </div>
      </div>
      <div className={styles.column}>
        <p className={styles.meta} data-testid="episode-meta">
          <span className={styles.workTitle}>{workTitle}</span>
          <span aria-hidden="true" className={styles.separator}>
            ▸
          </span>
          <span>{position}話目</span>
          {episode && (
            <>
              <span aria-hidden="true" className={styles.separator}>
                ▸
              </span>
              <span>
                状態: <span data-testid="episode-status">{episodeStatusLabel(episode.status)}</span>
              </span>
            </>
          )}
          {published && episode.publicPath && (
            <Link href={episode.publicPath} className={styles.publicLink}>
              公開ページを見る
            </Link>
          )}
        </p>
        <FieldErrors state={unpublishState} name="status" />
        <FieldErrors state={state} name="status" />
        {showPublishFailed && <FormMessage role="alert">下書きとして保存しましたが、公開できませんでした</FormMessage>}
        {/* 実行中は前回の結果がまだ残っているので出さない */}
        {lastOperation && !busy && (
          <Message operation={lastOperation} state={lastOperation === "unpublish" ? unpublishState : state} />
        )}
        <label htmlFor="title">
          <VisuallyHidden>タイトル</VisuallyHidden>
        </label>
        <input
          id="title"
          name="title"
          placeholder="タイトル"
          defaultValue={episode?.title}
          onChange={(event) => setTitle(event.target.value)}
          className={styles.title}
        />
        <FieldErrors state={state} name="title" />
        <label htmlFor="body">
          <VisuallyHidden>本文</VisuallyHidden>
        </label>
        <textarea
          id="body"
          name="body"
          placeholder="本文"
          rows={20}
          defaultValue={episode?.body}
          onChange={(event) => setBody(event.target.value)}
          className={styles.body}
        />
        <FieldErrors state={state} name="body" />
      </div>
    </Form>
  );
}

type Operation = "save" | "publish" | "unpublish";

const DONE_MESSAGES: Record<Operation, string> = {
  save: "保存しました",
  publish: "公開しました",
  unpublish: "非公開に戻しました",
};

function Message({ operation, state }: { operation: Operation; state: ActionState }) {
  if (state.status === "ok") return <FormMessage role="status">{DONE_MESSAGES[operation]}</FormMessage>;
  if (state.status === "error" && state.message) return <FormMessage role="alert">{state.message}</FormMessage>;
  return null;
}

function CloseIcon() {
  return (
    <svg className={styles.closeIcon} viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
