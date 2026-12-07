"use client";
import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { FieldErrors } from "@/components/field-errors";
import { Form } from "@/components/form";
import { FormMessage } from "@/components/form-message";
import { VisuallyHidden } from "@/components/visually-hidden";
import type { ActionState } from "@/lib/action-state";
import type { MyWork } from "@/lib/api/my-works";
import {
  GENRES,
  RATING_FLAGS,
  WORK_STATUSES,
  genreLabel,
  ratingFlagLabel,
  statusLabel,
} from "@/lib/work-attributes";
import {
  CATCHPHRASE_MAX_LENGTH,
  characterLength,
  remainingCatchphraseLength,
  workSubmitBlocker,
} from "@/lib/work-form";
import styles from "./work-form.module.css";

// 本家の作品の設定(/edit)と新しい作品(/new)の「基本設定とオプション」。作成(work なし)と編集で同じ入力欄を使う。
// 本家の「種類」(オリジナル・二次創作・魔法のiらんど)とコンテスト・自主企画への応募は、このプロジェクトにドメインが無いので出さない。
// 入力欄は非制御のまま、送信のボタンと字数の表示のために値を state にも写す
export function WorkForm(props: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  cancelHref: string;
  work?: MyWork;
}) {
  const { work } = props;
  const [state, action, pending] = useActionState(props.action, { status: "idle" });
  const [title, setTitle] = useState(work?.title ?? "");
  const [genre, setGenre] = useState<string>(work?.genre ?? "");
  const [catchphrase, setCatchphrase] = useState(work?.catchphrase ?? "");
  const [introduction, setIntroduction] = useState(work?.introduction ?? "");
  const blocker = workSubmitBlocker({ title, genre });
  const remaining = remainingCatchphraseLength(catchphrase);
  return (
    <Form action={action} noValidate>
      {work && <input type="hidden" name="workId" value={work.id} />}
      <div className={styles.titleRow}>
        <fieldset className={styles.statusGroup}>
          <legend>
            <VisuallyHidden>連載状態</VisuallyHidden>
          </legend>
          {WORK_STATUSES.map((status) => (
            <label key={status} className={styles.statusOption}>
              <input
                type="radio"
                name="status"
                value={status}
                defaultChecked={(work?.status ?? "ongoing") === status}
                className={styles.choiceInput}
              />
              <span className={styles.statusLabel}>{statusLabel(status)}</span>
            </label>
          ))}
        </fieldset>
        <div className={styles.titleField}>
          <label htmlFor="title">
            <VisuallyHidden>タイトル</VisuallyHidden>
          </label>
          <input
            id="title"
            name="title"
            placeholder="小説タイトル"
            defaultValue={work?.title}
            onChange={(event) => setTitle(event.target.value)}
            className={styles.titleInput}
          />
          <FieldErrors state={state} name="title" />
          <FieldErrors state={state} name="status" />
        </div>
      </div>

      <Section title="ジャンル" headingId="genre-heading">
        <fieldset aria-labelledby="genre-heading" className={styles.choices}>
          <p className={styles.description}>当てはまるジャンルを1つ選んでください。</p>
          <div className={styles.options}>
            {GENRES.map((value) => (
              <label key={value} className={styles.choice}>
                <input
                  type="radio"
                  name="genre"
                  value={value}
                  defaultChecked={work?.genre === value}
                  onChange={(event) => setGenre(event.target.value)}
                  className={styles.choiceInput}
                />
                <span className={styles.choiceLabel}>{genreLabel(value)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <FieldErrors state={state} name="genre" />
      </Section>

      <Section title="小説情報" bordered>
        <Item label="キャッチコピー" htmlFor="catchphrase">
          <p className={styles.description}>
            読者の関心を惹くフレーズを入力できます。{CATCHPHRASE_MAX_LENGTH}文字まで。
          </p>
          <input
            id="catchphrase"
            name="catchphrase"
            defaultValue={work?.catchphrase ?? ""}
            onChange={(event) => setCatchphrase(event.target.value)}
            className={styles.input}
          />
          <p className={styles.counter}>
            {remaining >= 0 && "残り"}
            <span data-testid="catchphrase-remaining" className={remaining < 0 ? styles.over : undefined}>
              {remaining}
            </span>
            文字
          </p>
          <FieldErrors state={state} name="catchphrase" />
        </Item>
        <Item label="紹介文" htmlFor="introduction">
          <p className={styles.description}>あらすじや登場人物の紹介など、小説の情報を入力できます。</p>
          <textarea
            id="introduction"
            name="introduction"
            rows={6}
            defaultValue={work?.introduction}
            onChange={(event) => setIntroduction(event.target.value)}
            className={styles.textarea}
          />
          <p className={styles.counter}>
            <span data-testid="introduction-count">{characterLength(introduction)}</span>文字
          </p>
          <FieldErrors state={state} name="introduction" />
        </Item>
        <Item label="セルフレイティング" headingId="rating-heading">
          <fieldset aria-labelledby="rating-heading" className={styles.choices}>
            <p className={styles.description}>執筆中の小説が以下の内容に該当する場合は選択してください。</p>
            <div className={styles.options}>
              {RATING_FLAGS.map((flag) => (
                <label key={flag} className={styles.choice}>
                  <input
                    type="checkbox"
                    name="rating_flags"
                    value={flag}
                    defaultChecked={work?.ratingFlags.includes(flag)}
                    className={styles.choiceInput}
                  />
                  <span className={styles.choiceLabel}>{ratingFlagLabel(flag)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <FieldErrors state={state} name="rating_flags" />
        </Item>
        <Item label="タグ" htmlFor="tags">
          <p className={styles.description}>読点・カンマ・改行で区切って、8個まで入力できます。</p>
          <input id="tags" name="tags" defaultValue={work?.tags.join("、")} className={styles.input} />
          <FieldErrors state={state} name="tags" />
        </Item>
      </Section>

      <div className={styles.footer}>
        <Button variant="primary" size="large" disabled={pending || blocker !== null}>
          {props.submitLabel}
        </Button>
        {blocker && <strong className={styles.blocker}>{blocker}</strong>}
        <Link href={props.cancelHref} className={styles.cancel}>
          キャンセル
        </Link>
        {state.status === "error" && state.message && <FormMessage role="alert">{state.message}</FormMessage>}
        {state.status === "ok" && <FormMessage role="status">保存しました</FormMessage>}
      </div>
    </Form>
  );
}

// 本家: 左の列(幅 135)に h3 の節の見出し、右に項目
function Section({
  title,
  headingId,
  bordered = false,
  children,
}: {
  title: string;
  headingId?: string;
  bordered?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={bordered ? styles.sectionBordered : styles.section}>
      <h3 id={headingId} className={styles.sectionHeading}>
        {title}
      </h3>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

// 本家: 左の列(幅 135)に h4 の項目の見出し、右に説明と入力欄
function Item({
  label,
  htmlFor,
  headingId,
  children,
}: {
  label: string;
  htmlFor?: string;
  headingId?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.item}>
      <h4 id={headingId} className={styles.itemHeading}>
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}
      </h4>
      <div className={styles.itemBody}>{children}</div>
    </div>
  );
}
