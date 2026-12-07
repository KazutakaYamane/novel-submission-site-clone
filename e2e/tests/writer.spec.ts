import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { createDraftEpisode, createWork, startDemoAuthor, notFoundHeading, waitForForm } from "./helpers";

// browser.newContext() で作ったコンテキストは Playwright が閉じないので、テストごとに閉じる
const openedContexts: BrowserContext[] = [];

test.afterEach(async () => {
  await Promise.all(openedContexts.splice(0).map((context) => context.close()));
});

async function openAsGuest(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  openedContexts.push(context);
  return context.newPage();
}

test("作品を作って話を書き、公開するとゲストに見え、非公開に戻すと見えなくなる", async ({ page, browser }) => {
  await startDemoAuthor(page);
  const editPath = await createWork(page, "星を継ぐ者たち");
  const workId = editPath.split("/").at(-1);

  await page.goto("/my/works");
  await expect(page.getByTestId("my-work").filter({ hasText: "星を継ぐ者たち" })).toContainText("未公開");

  const episodeId = (await createDraftEpisode(page, editPath, "第1話 はじまり")).split("/").at(-1);
  const publicPath = `/works/${workId}/episodes/${episodeId}`;

  await waitForForm(page, "保存");
  await page.getByLabel("本文").fill("本文の一行目\n本文の二行目");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByRole("status")).toHaveText("保存しました");
  await expect(page.getByTestId("episode-status")).toHaveText("下書き");

  const guest = await openAsGuest(browser);
  await guest.goto(publicPath);
  await expect(notFoundHeading(guest)).toBeVisible();

  await page.getByRole("button", { name: "公開", exact: true }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("公開中");
  await expect(page.getByRole("link", { name: "公開ページを見る" })).toHaveAttribute("href", publicPath);

  // キャッシュの破棄は worker 経由の非同期なので、反映されるまで開き直す。
  // 作品ページはまだキャッシュに無いので破棄の前でも新しく出るが、話ページは先に開いた 404 がキャッシュに残っている。
  // 目次のリンクをたどると、破棄の前に prefetch した 404 が出ることがあるので、話ページも開き直して待つ
  await expect(async () => {
    await guest.goto(`/works/${workId}`);
    await expect(guest.getByRole("link", { name: "第1話 はじまり" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(guest.getByText("宇宙、群像劇")).toBeVisible();
  await expect(async () => {
    await guest.goto(publicPath);
    await expect(guest.getByText("本文の二行目")).toBeVisible({ timeout: 1000 });
  }).toPass();

  await page.goto(editPath);
  await expect(page.getByTestId("episode").filter({ hasText: "第1話 はじまり" })).toContainText("公開中");
  await page.goto("/my/works");
  await expect(page.getByTestId("my-work").filter({ hasText: "星を継ぐ者たち" })).toContainText("公開中");

  await page.goto(publicPath.replace("/works/", "/my/works/"));
  await waitForForm(page, "非公開に戻す");
  await page.getByRole("button", { name: "非公開に戻す" }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("下書き");

  await expect(async () => {
    await guest.goto(publicPath);
    await expect(notFoundHeading(guest)).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("本文のルビと傍点が、ゲストの話ページでルビと傍点として表示される", async ({ page, browser }) => {
  await startDemoAuthor(page);
  const editPath = await createWork(page, "記法を確かめる作品");
  const workId = editPath.split("/").at(-1);
  const episodeId = (await createDraftEpisode(page, editPath, "第1話")).split("/").at(-1);

  await waitForForm(page, "保存");
  await page.getByLabel("本文").fill("｜ロンドン《倫敦》の《《霧》》");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByRole("status")).toHaveText("保存しました");
  await page.getByRole("button", { name: "公開", exact: true }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("公開中");

  const guest = await openAsGuest(browser);
  const body = guest.getByRole("article");
  // キャッシュの破棄は worker 経由の非同期なので、反映されるまで開き直す
  await expect(async () => {
    await guest.goto(`/works/${workId}/episodes/${episodeId}`);
    await expect(body.locator("rt")).toHaveText("倫敦", { timeout: 1000 });
  }).toPass();
  await expect(body.locator("ruby")).toContainText("ロンドン");
  await expect(body.locator("em")).toHaveText("霧");
  // computed value は既定の filled を省いて返す
  await expect(body.locator("em")).toHaveCSS("text-emphasis-style", "sesame");
  await expect(body.locator("em")).toHaveCSS("font-style", "normal");
});

test("エディタの完了の表示は直前の操作のものだけを出し、入力を始めると消える", async ({ page }) => {
  await startDemoAuthor(page);
  const editPath = await createWork(page, "表示を確かめる作品");
  await createDraftEpisode(page, editPath, "第1話");
  await waitForForm(page, "保存");

  await page.getByLabel("本文").fill("本文");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByRole("status")).toHaveText("保存しました");
  await page.getByLabel("本文").pressSequentially("を足す");
  await expect(page.getByRole("status")).toHaveCount(0);

  await page.getByRole("button", { name: "公開", exact: true }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("公開中");
  await expect(page.getByRole("status")).toHaveText("公開しました");

  await page.getByRole("button", { name: "非公開に戻す" }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("下書き");
  await expect(page.getByRole("status")).toHaveText("非公開に戻しました");
});

test("キャッチコピーが長すぎるまま作品を作ろうとすると、キャッチコピーの欄にエラーが出る", async ({ page }) => {
  await startDemoAuthor(page);
  await page.goto("/my/works/new");
  await waitForForm(page, "作品を作る");
  await page.getByLabel("タイトル").fill("作れない作品");
  await page.getByLabel("紹介文").fill("あらすじの本文");
  await page.getByRole("radio", { name: "SF" }).check();
  await page.getByLabel("キャッチコピー").fill("あ".repeat(36));
  await page.getByRole("button", { name: "作品を作る" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("キャッチコピーは35文字以内で入力してください");
  await expect(page).toHaveURL("/my/works/new");
});

test("作品フォームで 422 が返っても、入力した値が残る", async ({ page }) => {
  await startDemoAuthor(page);
  await page.goto("/my/works/new");
  await waitForForm(page, "作品を作る");
  const catchphrase = "長すぎて残したいキャッチコピー".repeat(3);
  await page.getByLabel("タイトル").fill("残したいタイトル");
  await page.getByRole("radio", { name: "完結済" }).check();
  await page.getByLabel("キャッチコピー").fill(catchphrase);
  await page.getByLabel("紹介文").fill("残したいあらすじ");
  await page.getByRole("radio", { name: "SF" }).check();
  await page.getByLabel("タグ").fill("宇宙、群像劇");
  await page.getByRole("checkbox", { name: "暴力描写有り" }).check();
  await page.getByRole("button", { name: "作品を作る" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("キャッチコピーは35文字以内で入力してください");
  await expect(page.getByLabel("タイトル")).toHaveValue("残したいタイトル");
  await expect(page.getByRole("radio", { name: "完結済" })).toBeChecked();
  await expect(page.getByLabel("キャッチコピー")).toHaveValue(catchphrase);
  await expect(page.getByLabel("紹介文")).toHaveValue("残したいあらすじ");
  await expect(page.getByRole("radio", { name: "SF" })).toBeChecked();
  await expect(page.getByLabel("タグ")).toHaveValue("宇宙、群像劇");
  await expect(page.getByRole("checkbox", { name: "暴力描写有り" })).toBeChecked();
});

test("エディタで 422 が返っても、書いた本文が残る", async ({ page }) => {
  await startDemoAuthor(page);
  const editPath = await createWork(page, "本文を残す作品");
  await createDraftEpisode(page, editPath, "第1話");
  await waitForForm(page, "保存");

  await page.getByLabel("タイトル", { exact: true }).fill("");
  await page.getByLabel("本文").fill("保存できなかった本文");
  await page.getByRole("button", { name: "保存" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toHaveText("タイトルを入力してください");
  await expect(page.getByLabel("本文")).toHaveValue("保存できなかった本文");
  await expect(page.getByLabel("タイトル", { exact: true })).toHaveValue("");
});

test("他人の作品・存在しない作品の作品の管理・作品の設定・新しい話の画面は 404 になる", async ({ page, browser }) => {
  await startDemoAuthor(page);
  const editPath = await createWork(page, "他人には見せない作品");
  const missingPath = "/my/works/0192f0a0-0000-7000-8000-000000000000";

  const other = await openAsGuest(browser);
  await startDemoAuthor(other);
  for (const suffix of ["", "/edit", "/episodes/new"]) {
    await other.goto(`${editPath}${suffix}`);
    await expect(notFoundHeading(other)).toBeVisible();
    await page.goto(`${missingPath}${suffix}`);
    await expect(notFoundHeading(page)).toBeVisible();
  }
});
