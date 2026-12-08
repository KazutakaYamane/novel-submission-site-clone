import { expect, test, type Browser, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { createDraftEpisode, createWork, startDemoAuthor, waitForForm } from "./helpers";

// 本家のワークスペース(ダッシュボード・作品の一覧・作品の管理・作品の設定・話の編集)の computed style(ui-reference/live/*.json)と比べる。PC は 1280×800、スマホは 390×844
const PC = { width: 1280, height: 800 };
const SP = { width: 390, height: 844 };

const WORK_TITLE = "ワークスペースを確かめる作品";
// 話が無く、キャッチコピーとタグが空の完結済の作品(紹介文は Laravel が必須にしている)。絞り込み・空の行・「追加」を確かめる
const EMPTY_WORK_TITLE = "あいうえお完結した作品";

let storageState: BrowserContextOptions["storageState"];
let editPath: string;
let emptyWorkPath: string;
let episodePath: string;
let authorName: string;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  authorName = await startDemoAuthor(page);
  emptyWorkPath = await createWork(page, EMPTY_WORK_TITLE);
  await page.goto(`${emptyWorkPath}/edit`);
  await waitForForm(page, "変更を保存");
  await page.getByRole("radio", { name: "完結済" }).check();
  await page.getByLabel("キャッチコピー").fill("");
  await page.getByLabel("タグ").fill("");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByRole("status")).toHaveText("保存しました");

  await page.goto("/my/works");
  editPath = await createWork(page, WORK_TITLE);
  episodePath = await createDraftEpisode(page, editPath, "第1話");
  storageState = await context.storageState();
  await context.close();
});

async function openAsAuthor(browser: Browser, viewport: typeof PC, path: string): Promise<Page> {
  const context = await browser.newContext({ storageState, viewport });
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

// EDIT は作品の管理、SETTINGS は作品の設定。作品の ID は beforeAll で決まる
function workspacePath(path: string): string {
  if (path === "EDIT") return editPath;
  if (path === "SETTINGS") return `${editPath}/edit`;
  return path;
}

// 中身は Suspense の後から届くので、表示されるのを待ってから測る
async function box(locator: Locator) {
  await expect(locator).toBeVisible();
  const b = await locator.boundingBox();
  if (!b) throw new Error(`${locator} が表示されていない`);
  return b;
}

const style = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

test.describe("PC の幅(1280px)", () => {
  test("ワークスペースの画面に、幅 200px のサイドバーと高さ 50px の右上の帯が出て、上の帯は出ない", async ({
    browser,
  }) => {
    for (const path of ["/my", "/my/works", "/my/works/new", "EDIT", "SETTINGS"]) {
      const page = await openAsAuthor(browser, PC, workspacePath(path));
      const sidebar = page.getByTestId("workspace-sidebar");
      expect(await box(sidebar)).toMatchObject({ x: 0, y: 0, width: 200, height: 800 });
      await expect(sidebar).toHaveCSS("background-color", "rgb(242, 241, 240)");
      const logo = sidebar.getByRole("link", { name: "ワークスペース" });
      await expect(logo).toHaveAttribute("href", "/my");
      expect(await box(logo.locator("svg"))).toMatchObject({ x: 32, y: 32, width: 30, height: 30 });

      const nav = page.getByRole("navigation", { name: "ワークスペース" });
      const dashboard = nav.getByRole("link", { name: "ダッシュボード" });
      const works = nav.getByRole("link", { name: "小説" });
      await expect(dashboard).toHaveAttribute("href", "/my");
      await expect(works).toHaveAttribute("href", "/my/works");
      expect(await box(dashboard)).toMatchObject({ x: 0, y: 82, width: 200, height: 34 });
      expect(await box(works)).toMatchObject({ x: 0, y: 116, width: 200, height: 34 });
      await expect(works).toHaveCSS("font-size", "14px");

      const bar = page.getByTestId("workspace-bar");
      expect(await box(bar)).toMatchObject({ x: 200, y: 0, width: 1080, height: 50 });
      const top = bar.getByRole("link", { name: "トップ" });
      await expect(top).toHaveAttribute("href", "/");
      await expect(top).toHaveCSS("font-size", "12.6px");
      await expect(bar.getByTestId("header-user-name")).toHaveText(authorName);
      await expect(bar.getByTestId("header-user-name")).toHaveCSS("font-size", "12.6px");
      await expect(bar.getByRole("button", { name: "ログアウト" })).toHaveCSS("font-size", "12.6px");
      // 右上の帯の右端は、サイドバーの右の中身と同じ 34px の余白
      const logout = await box(bar.getByRole("button", { name: "ログアウト" }));
      expect(logout.x + logout.width).toBe(1280 - 34);

      // スマホの 1 段目と 2 段目は出さない
      await expect(page.getByRole("button", { name: "アカウントのメニュー" })).toBeHidden();
      await expect(page.getByRole("banner").getByRole("link", { name: "ワークスペース" })).toHaveCount(1);
      await page.context().close();
    }
  });

  test("右上の帯の左に今の画面の名前が出て、サイドバーの今いる項目は太字になる", async ({ browser }) => {
    const cases = [
      { path: "/my", title: "ダッシュボード", current: "ダッシュボード", ariaCurrent: "page" },
      { path: "/my/works", title: "小説", current: "小説", ariaCurrent: "page" },
      { path: "/my/works/new", title: "新しい小説を作成", current: "小説", ariaCurrent: "true" },
      { path: "EDIT", title: WORK_TITLE, current: "小説", ariaCurrent: "true" },
      { path: "SETTINGS", title: WORK_TITLE, current: "小説", ariaCurrent: "true" },
    ];
    for (const { path, title, current, ariaCurrent } of cases) {
      const page = await openAsAuthor(browser, PC, workspacePath(path));
      const name = page.getByTestId("workspace-bar").getByTestId("workspace-page-name");
      await expect(name).toHaveText(title);
      await expect(name).toHaveCSS("font-size", "14px");
      await expect(name).toHaveCSS("font-weight", "700");
      expect((await box(name)).x).toBe(234);

      const nav = page.getByRole("navigation", { name: "ワークスペース" });
      const currentLink = nav.getByRole("link", { name: current });
      await expect(currentLink).toHaveAttribute("aria-current", ariaCurrent);
      await expect(currentLink).toHaveCSS("font-weight", "700");
      // 今いる項目の左端の黒い縦線
      expect(
        await currentLink.evaluate((element) => getComputedStyle(element, "::before").getPropertyValue("background-color")),
      ).toBe("rgb(0, 0, 0)");
      const other = nav.getByRole("link", { name: current === "小説" ? "ダッシュボード" : "小説" });
      await expect(other).not.toHaveAttribute("aria-current");
      await expect(other).toHaveCSS("font-weight", "400");
      await page.context().close();
    }
  });

  test("ダッシュボードの見出しは 24px の太字で、「最近更新した小説」の箱はサイドバーの右から 34px・幅 682px", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my");
    const heading = page.getByRole("heading", { level: 1, name: `${authorName}さんのダッシュボード` });
    await expect(heading).toHaveCSS("font-size", "24px");
    await expect(heading).toHaveCSS("font-weight", "700");
    expect(await box(heading)).toMatchObject({ x: 234, y: 51 });

    const recent = page.getByRole("region", { name: "最近更新した小説" });
    expect(await box(recent)).toMatchObject({ x: 234, y: 110, width: 682 });
    const toggle = recent.getByRole("button", { name: "最近更新した小説" });
    expect(await box(toggle)).toMatchObject({ height: 32, width: 680 });
    await expect(toggle).toHaveCSS("background-color", "rgb(242, 241, 240)");
    await expect(toggle).toHaveCSS("font-size", "12px");

    const row = recent.getByTestId("recent-work").first();
    const badge = row.getByText(/^(未公開|公開中)$/);
    expect(await box(badge)).toMatchObject({ x: 247, y: 157, width: 80, height: 20 });
    await expect(badge).toHaveCSS("font-size", "12px");
    const title = row.getByText("ワークスペースを確かめる作品");
    await expect(title).toHaveCSS("font-size", "15px");
    await expect(title).toHaveCSS("font-weight", "700");
    expect((await box(title)).x).toBe(343);

    const all = recent.getByRole("link", { name: "すべての小説を見る" });
    expect((await box(all)).height).toBe(42);
    await expect(all).toHaveCSS("font-size", "14px");
  });

  test("「最近更新した小説」の見出しのボタンで箱の中身を閉じ、もう一度押すと開く", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, "/my");
    const recent = page.getByRole("region", { name: "最近更新した小説" });
    const toggle = recent.getByRole("button", { name: "最近更新した小説" });
    const row = recent.getByTestId("recent-work").first();
    await expect(row).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    // ハイドレーション前のクリックは何も起こさないので、閉じるまで押し直す
    await expect(async () => {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false", { timeout: 500 });
    }).toPass();
    await expect(row).toBeHidden();
    await expect(recent.getByRole("link", { name: "すべての小説を見る" })).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect((await box(recent)).height).toBe(34);

    await toggle.click();
    await expect(row).toBeVisible();
    await expect(row.getByRole("link")).toHaveAttribute("href", editPath);
  });

  test("作品の一覧の見出し「小説」は 24px の太字で、横の作品数は 18px #666。「新しい小説を作成」は中身の右端に塗りで置く", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const heading = page.getByRole("heading", { level: 1, name: "小説" });
    expect(await box(heading)).toMatchObject({ x: 234, y: 51 });
    await expect(heading).toHaveCSS("font-size", "24px");
    await expect(heading).toHaveCSS("font-weight", "700");
    const count = page.getByTestId("work-count");
    await expect(count).toHaveText(String(await page.getByTestId("my-work").count()));
    await expect(count).toHaveCSS("font-size", "18px");
    await expect(count).toHaveCSS("color", "rgb(102, 102, 102)");

    const create = page.getByRole("link", { name: "新しい小説を作成" });
    await expect(create).toHaveAttribute("href", "/my/works/new");
    await expect(create).toHaveCSS("background-color", "rgb(75, 170, 224)");
    await expect(create).toHaveCSS("border", "1px solid rgb(9, 144, 204)");
    await expect(create).toHaveCSS("border-radius", "3px");
    await expect(create).toHaveCSS("font-size", "12px");
    await expect(create).toHaveCSS("font-weight", "700");
    const createBox = await box(create);
    expect(createBox).toMatchObject({ y: 100, height: 30 });
    expect(createBox.x + createBox.width).toBe(1246);
  });

  test("作品の行は高さ 64 で、札 80×20 と話数・開閉のボタン・15px の作品名・右に「エピソードを書く」と「作品の設定」が並ぶ", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const row = page.getByTestId("my-work").filter({ hasText: WORK_TITLE });
    const rowBox = await box(row);
    // 下線 1px を含む
    expect(rowBox).toMatchObject({ x: 234, width: 1012, height: 65 });
    await expect(row).toHaveCSS("border-bottom", "1px solid rgb(221, 221, 221)");

    const badge = row.getByText("未公開", { exact: true });
    expect(await box(badge)).toMatchObject({ x: 234, y: rowBox.y + 14, width: 80, height: 20 });
    await expect(row.getByText("1話", { exact: true })).toHaveCSS("font-size", "12px");
    expect(await box(row.getByRole("button", { name: "エピソードを表示" }))).toMatchObject({
      x: 314,
      width: 46,
      height: 48,
    });
    const title = row.getByRole("link", { name: WORK_TITLE, exact: true });
    await expect(title).toHaveAttribute("href", editPath);
    await expect(title).toHaveCSS("font-size", "15px");
    await expect(title).toHaveCSS("font-weight", "700");
    expect((await box(title)).x).toBe(360);

    const write = row.getByRole("link", { name: "エピソードを書く" });
    await expect(write).toHaveAttribute("href", `${editPath}/episodes/new`);
    expect(await box(write)).toMatchObject({ x: 1138, width: 36, height: 48 });
    const settings = row.getByRole("link", { name: "作品の設定" });
    await expect(settings).toHaveAttribute("href", `${editPath}/edit`);
    expect(await box(settings)).toMatchObject({ x: 1210, width: 36, height: 48 });
  });

  test("「全ての小説 ⌄」で連載中・完結済・未公開に絞り込め、選んだ値は URL に入って再読み込みしても残る", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const all = await page.getByTestId("my-work").count();
    const filter = page.getByRole("button", { name: "全ての小説" });
    await expect(filter).toHaveCSS("font-size", "14px");
    expect(await box(filter)).toMatchObject({ x: 234, y: 102 });

    // ハイドレーション前のクリックは何も起こさないので、開くまで押し直す
    await expect(async () => {
      await filter.click();
      await expect(filter).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
    }).toPass();
    const menu = page.getByRole("list", { name: "絞り込み" });
    const current = menu.getByRole("link", { name: /^全ての小説/ });
    await expect(current).toHaveAttribute("aria-current", "true");
    await expect(current).toHaveCSS("color", "rgb(9, 144, 204)");
    await expect(current).toHaveCSS("font-weight", "700");
    await expect(current).toContainText(String(all));
    await expect(menu.getByRole("link", { name: /^完結済/ })).toContainText("1");
    await expect(menu.getByRole("link", { name: /^連載中/ })).toHaveCSS("font-weight", "400");

    await menu.getByRole("link", { name: /^完結済/ }).click();
    await expect(page).toHaveURL("/my/works?filter=completed");
    await expect(page.getByTestId("my-work")).toHaveCount(1);
    await expect(page.getByTestId("my-work")).toContainText(EMPTY_WORK_TITLE);
    await expect(page.getByRole("button", { name: "完結済" })).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("my-work")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "完結済" })).toBeVisible();

    // 公開した話が無い作品
    await page.goto("/my/works?filter=unpublished");
    await expect(page.getByTestId("my-work").filter({ hasText: WORK_TITLE })).toHaveCount(1);
  });

  test("「更新日が新しい順 ⌄」で 6 通りに並べ替えられ、選んだ並び順は URL に入る", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const sort = page.getByRole("button", { name: "更新日が新しい順" });
    expect(await box(sort)).toMatchObject({ y: 102 });
    await expect(async () => {
      await sort.click();
      await expect(sort).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
    }).toPass();
    const menu = page.getByRole("list", { name: "並び順" });
    await expect(menu.getByRole("link")).toHaveText([
      "更新日が新しい順",
      "更新日が古い順",
      "作成日が新しい順",
      "作成日が古い順",
      "タイトル順",
      "タイトル順（降順）",
    ]);
    await expect(menu.getByRole("link", { name: "更新日が新しい順" })).toHaveAttribute("aria-current", "true");
    // 最後に作ってから話を足した作品が、更新日が最も新しい
    await expect(page.getByTestId("my-work").first()).toContainText(WORK_TITLE);

    await menu.getByRole("link", { name: "タイトル順", exact: true }).click();
    await expect(page).toHaveURL("/my/works?sort=title_asc");
    // 「あいうえお」で始まる作品が先頭
    await expect(page.getByTestId("my-work").first()).toContainText(EMPTY_WORK_TITLE);
    await page.reload();
    await expect(page.getByTestId("my-work").first()).toContainText(EMPTY_WORK_TITLE);
    await expect(page.getByRole("button", { name: "タイトル順" })).toBeVisible();
  });

  test("「⌄」で行を開くと背景が薄い灰色になって話の一覧が出て、開いた状態は再読み込みしても残る。開いても Laravel を呼ばない", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const row = page.getByTestId("my-work").filter({ hasText: WORK_TITLE });
    const toggle = row.getByRole("button", { name: "エピソードを表示" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const episodes = row.getByRole("list", { name: "エピソード" });
    await expect(episodes).toBeHidden();

    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await expect(async () => {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
    }).toPass();
    expect(posts).toEqual([]);
    await expect(row).toHaveCSS("background-color", "rgb(250, 250, 249)");
    const episode = episodes.getByRole("link", { name: /第1話/ });
    await expect(episode).toHaveAttribute("href", episodePath);
    await expect(episode).toContainText("下書き");
    await expect(episode).toContainText(/\d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2}/);

    await page.reload();
    await expect(row.getByRole("button", { name: "エピソードを表示" })).toHaveAttribute("aria-expanded", "true");
    await expect(episodes.getByRole("link", { name: /第1話/ })).toBeVisible();

    await row.getByRole("button", { name: "エピソードを表示" }).click();
    await expect(episodes).toBeHidden();
    await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("話の無い作品の行を開くと「まだエピソードはありません 作成」が出る", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const row = page.getByTestId("my-work").filter({ hasText: EMPTY_WORK_TITLE });
    const toggle = row.getByRole("button", { name: "エピソードを表示" });
    await expect(async () => {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
    }).toPass();
    await expect(row.getByText("まだエピソードはありません")).toBeVisible();
    await expect(row.getByRole("link", { name: "作成", exact: true })).toHaveAttribute(
      "href",
      `${emptyWorkPath}/episodes/new`,
    );
  });

  test("作品の一覧の「エピソードを書く」で新しい話の画面へ移る", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    await page.getByTestId("my-work").filter({ hasText: WORK_TITLE }).getByRole("link", { name: "エピソードを書く" }).click();
    await expect(page).toHaveURL(`${editPath}/episodes/new`);
    await expect(page.getByTestId("editor-bar")).toContainText("新しいエピソードを作成");
  });

  test("作品の管理のパンくずは「小説 > 作品名」24px で、右に作品の設定への歯車がある。設定のフォームは無い", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, editPath);
    const breadcrumb = page.getByRole("navigation", { name: "パンくずリスト" });
    const parent = breadcrumb.getByRole("link", { name: "小説" });
    await expect(parent).toHaveAttribute("href", "/my/works");
    await expect(parent).toHaveCSS("font-size", "24px");
    await expect(parent).toHaveCSS("color", "rgb(102, 102, 102)");
    expect(await box(parent)).toMatchObject({ x: 234, y: 51 });
    const heading = breadcrumb.getByRole("heading", { level: 1, name: WORK_TITLE });
    await expect(heading).toHaveCSS("font-size", "24px");
    await expect(heading).toHaveCSS("font-weight", "700");
    await expect(page.getByRole("main").getByRole("link", { name: "作品の設定" }).first()).toHaveAttribute(
      "href",
      `${editPath}/edit`,
    );
    await expect(page.getByLabel("タイトル")).toHaveCount(0);
  });

  test("作品の管理に「小説情報」(左、幅 200)と「小説設定」(残りの幅)の箱が並び、見出しのボタンで開閉する", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, editPath);
    const info = page.getByRole("region", { name: "小説情報" });
    const infoBox = await box(info);
    expect(infoBox).toMatchObject({ x: 234, width: 200 });
    await expect(info).toHaveCSS("border-radius", "4px");
    const infoToggle = info.getByRole("button", { name: "小説情報" });
    expect((await box(infoToggle)).height).toBe(30);
    await expect(infoToggle).toHaveCSS("font-size", "12px");
    await expect(infoToggle).toHaveCSS("font-weight", "700");
    await expect(info.getByText("未公開", { exact: true })).toBeVisible();
    await expect(info.getByText("1話", { exact: true })).toBeVisible();
    await expect(info.getByTestId("published-character-count")).toHaveText("0");
    await expect(info.getByText(/^下書き含む \d+文字$/)).toHaveCSS("font-size", "11.5px");
    await expect(info.getByText("最終更新日")).toHaveCSS("color", "rgb(102, 102, 102)");
    await expect(info.getByText("未定")).toBeVisible();

    const settings = page.getByRole("region", { name: "小説設定" });
    const settingsBox = await box(settings);
    expect(settingsBox.y).toBe(infoBox.y);
    expect(settingsBox.x + settingsBox.width).toBe(1246);
    const edit = settings.getByRole("link", { name: "編集", exact: true });
    await expect(edit).toHaveAttribute("href", `${editPath}/edit`);
    await expect(edit).toHaveCSS("font-size", "12px");
    await expect(edit).toHaveCSS("color", "rgb(0, 129, 194)");
    await expect(settings.getByText("キャッチコピー")).toHaveCSS("text-align", "right");
    await expect(settings.getByText("最後の星が消える夜に")).toBeVisible();
    await expect(settings.getByText("SF")).toBeVisible();

    await expect(async () => {
      await infoToggle.click();
      await expect(infoToggle).toHaveAttribute("aria-expanded", "false", { timeout: 500 });
    }).toPass();
    await expect(info.getByText("未定")).toBeHidden();
  });

  test("空の小説設定の項目は「追加」で作品の設定へ移る", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, emptyWorkPath);
    const settings = page.getByRole("region", { name: "小説設定" });
    const add = settings.getByRole("link", { name: "追加" });
    await expect(add).toHaveCount(2);
    for (const link of await add.all()) await expect(link).toHaveAttribute("href", `${emptyWorkPath}/edit`);
  });

  test("「章とエピソード」は 20px の太字で、「次のエピソードを執筆」は塗りのボタン。話の行は高さ 50 で、札・題名・「編集」・文字数・最終更新が並ぶ", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, editPath);
    const heading = page.getByRole("heading", { level: 2, name: "章とエピソード" });
    await expect(heading).toHaveCSS("font-size", "20px");
    await expect(heading).toHaveCSS("font-weight", "700");
    const next = page.getByRole("link", { name: "次のエピソードを執筆" });
    await expect(next).toHaveAttribute("href", `${editPath}/episodes/new`);
    await expect(next).toHaveCSS("background-color", "rgb(75, 170, 224)");
    expect((await box(next)).height).toBe(30);

    const row = page.getByTestId("episode").first();
    // 下線 1px を含む
    expect((await box(row)).height).toBe(51);
    const badge = row.getByText("下書き");
    expect(await box(badge)).toMatchObject({ width: 55, height: 16 });
    await expect(badge).toHaveCSS("font-size", "10px");
    await expect(badge).toHaveCSS("background-color", "rgb(238, 238, 238)");
    await expect(badge).toHaveCSS("color", "rgb(153, 153, 153)");
    const title = row.getByRole("link", { name: "第1話", exact: true });
    await expect(title).toHaveAttribute("href", episodePath);
    await expect(title).toHaveCSS("font-size", "14px");
    const edit = row.getByRole("link", { name: "第1話を編集" });
    await expect(edit).toHaveAttribute("href", episodePath);
    await expect(edit).toHaveText("編集");
    await expect(edit).toHaveCSS("color", "rgb(9, 144, 204)");
    await expect(edit).toHaveCSS("font-size", "11.5px");
    const characters = row.getByText("0文字");
    await expect(characters).toHaveCSS("font-size", "11.5px");
    await expect(characters).toHaveCSS("color", "rgb(102, 102, 102)");
    await expect(row.getByText(/\d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2} 最終更新/)).toHaveCSS("font-size", "11.5px");
  });

  test("話の無い作品では「エピソードを執筆」になる", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, emptyWorkPath);
    await expect(page.getByRole("link", { name: "エピソードを執筆", exact: true })).toHaveAttribute(
      "href",
      `${emptyWorkPath}/episodes/new`,
    );
  });

  test("作品の設定はパンくず「小説 > 作品名 > 編集」と「基本設定とオプション」のタブを持ち、見出しと説明は本家の大きさ", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/edit`);
    const breadcrumb = page.getByRole("navigation", { name: "パンくずリスト" });
    await expect(breadcrumb.getByRole("link", { name: "小説" })).toHaveAttribute("href", "/my/works");
    await expect(breadcrumb.getByRole("link", { name: WORK_TITLE })).toHaveAttribute("href", editPath);
    const heading = breadcrumb.getByRole("heading", { level: 1, name: "編集" });
    await expect(heading).toHaveCSS("font-size", "24px");
    await expect(heading).toHaveCSS("font-weight", "700");
    const tab = page.getByRole("tab", { name: "基本設定とオプション" });
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(tab).toHaveCSS("font-size", "14px");
    await expect(tab).toHaveCSS("font-weight", "700");
    expect((await box(tab)).x + (await box(tab)).width).toBeLessThanOrEqual(1246);

    await expect(page.getByRole("radio", { name: "連載中" })).toBeChecked();
    await expect(page.getByLabel("タイトル")).toHaveValue(WORK_TITLE);
    await expect(page.getByRole("radio", { name: "SF" })).toBeChecked();
    const section = page.getByRole("heading", { level: 3, name: "小説情報" });
    await expect(section).toHaveCSS("font-size", "16.8px");
    await expect(section).toHaveCSS("font-weight", "700");
    const item = page.getByRole("heading", { level: 4, name: "キャッチコピー" });
    await expect(item).toHaveCSS("font-size", "14px");
    await expect(item).toHaveCSS("font-weight", "700");
    const description = page.getByText("読者の目を引くフレーズを入力できます（35文字まで）。");
    await expect(description).toHaveCSS("font-size", "14px");
    await expect(description).toHaveCSS("color", "rgb(68, 68, 68)");
    await expect(page.getByRole("link", { name: "キャンセル" })).toHaveAttribute("href", editPath);
  });

  test("キャッチコピーの下右に残りの字数、紹介文の下右に字数が出て、上限を超えると赤のマイナスになる", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/edit`);
    await waitForForm(page, "変更を保存");
    const remaining = page.getByTestId("catchphrase-remaining");
    // 「最後の星が消える夜に」は 10 文字
    await expect(remaining).toHaveText("25");
    await expect(remaining).toHaveCSS("font-size", "14px");
    await expect(remaining).toHaveCSS("color", "rgb(153, 153, 153)");
    await expect(page.getByTestId("introduction-count")).toHaveText("7");

    await page.getByLabel("キャッチコピー").fill("あ".repeat(38));
    await expect(remaining).toHaveText("-3");
    await expect(remaining).toHaveCSS("color", "rgb(242, 62, 72)");
    await page.getByLabel("紹介文").fill("紹介");
    await expect(page.getByTestId("introduction-count")).toHaveText("2");
  });

  test("作品の設定はタイトルが空のあいだ「変更を保存」を押せず、横に理由が出る。保存すると作品の管理に出る", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/edit`);
    await waitForForm(page, "変更を保存");
    const save = page.getByRole("button", { name: "変更を保存" });
    await expect(save).toBeEnabled();
    await expect(save).toHaveCSS("font-size", "15px");
    await expect(save).toHaveCSS("font-weight", "700");
    expect((await box(save)).height).toBe(33);

    await page.getByLabel("タイトル").fill(" ");
    await expect(save).toBeDisabled();
    await expect(save).toHaveCSS("background-color", "rgb(238, 238, 238)");
    await expect(save).toHaveCSS("color", "rgb(170, 170, 170)");
    const reason = page.getByText("小説タイトルの入力が必要です");
    await expect(reason).toHaveCSS("font-size", "12px");
    await expect(reason).toHaveCSS("color", "rgb(102, 102, 102)");

    await page.getByLabel("タイトル").fill(WORK_TITLE);
    await page.getByLabel("キャッチコピー").fill("新しいキャッチコピー");
    await save.click();
    await expect(page.getByRole("status")).toHaveText("保存しました");
    await page.goto(editPath);
    await expect(page.getByRole("region", { name: "小説設定" }).getByText("新しいキャッチコピー")).toBeVisible();

    await page.goto(`${editPath}/edit`);
    await waitForForm(page, "変更を保存");
    await page.getByLabel("キャッチコピー").fill("最後の星が消える夜に");
    await page.getByRole("button", { name: "変更を保存" }).click();
    await expect(page.getByRole("status")).toHaveText("保存しました");
  });

  test("新しい作品はパンくず「小説 > 新しい小説を作成」で、タイトルとジャンルがそろうまで「作品を作る」を押せない", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works/new");
    const breadcrumb = page.getByRole("navigation", { name: "パンくずリスト" });
    await expect(breadcrumb.getByRole("link", { name: "小説" })).toHaveAttribute("href", "/my/works");
    await expect(breadcrumb.getByRole("heading", { level: 1, name: "新しい小説を作成" })).toBeVisible();
    await waitForForm(page, "作品を作る");
    const submit = page.getByRole("button", { name: "作品を作る" });
    await expect(submit).toBeDisabled();
    await expect(page.getByText("小説タイトルの入力とジャンルの選択が必要です")).toBeVisible();

    await page.getByLabel("タイトル").fill("まだ作らない作品");
    await expect(page.getByText("ジャンルの選択が必要です")).toBeVisible();
    await expect(submit).toBeDisabled();
    await page.getByRole("radio", { name: "ホラー" }).check();
    await expect(submit).toBeEnabled();
    await expect(submit).toHaveCSS("background-color", "rgb(75, 170, 224)");
    await expect(page.getByRole("link", { name: "キャンセル" })).toHaveAttribute("href", "/my/works");
  });

  test("話の編集の上の帯は高さ 50 で、「保存」(57×30、灰色)と「公開」(85×30、塗り)は変更が無くても押せる", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, episodePath);
    await expect(page.getByRole("banner")).toHaveCount(0);
    const bar = page.getByTestId("editor-bar");
    await expect(bar).toHaveCSS("position", "fixed");
    expect(await box(bar)).toMatchObject({ y: 0, height: 50, width: 1280 });
    await expect(bar.getByRole("link", { name: "作品の管理に戻る" })).toHaveAttribute("href", editPath);
    await expect(bar.getByText("第1話を編集")).toHaveCSS("font-size", "14px");

    await waitForForm(page, "保存");
    const save = bar.getByRole("button", { name: "保存" });
    await expect(save).toBeEnabled();
    expect(await box(save)).toMatchObject({ width: 57, height: 30 });
    await expect(save).toHaveCSS("background-color", "rgb(221, 221, 221)");
    await expect(save).toHaveCSS("border", "1px solid rgb(187, 187, 187)");
    await expect(save).toHaveCSS("border-radius", "3px");
    await expect(save).toHaveCSS("font-size", "12px");
    const publish = bar.getByRole("button", { name: "公開", exact: true });
    await expect(publish).toBeEnabled();
    const publishBox = await box(publish);
    expect(publishBox).toMatchObject({ width: 85, height: 30 });
    expect(publishBox.x + publishBox.width).toBe(1280 - 10);
    await expect(publish).toHaveCSS("background-color", "rgb(75, 170, 224)");
    await expect(publish).toHaveCSS("border-radius", "3px");
  });

  test("話の編集の本文の列は「作品名 ▸ N話目」12px #999、題名の欄 24.5px、本文 17.5px 行 1.8 の明朝体", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, episodePath);
    const meta = page.getByTestId("episode-meta");
    await expect(meta).toContainText(`${WORK_TITLE}▸1話目`);
    await expect(meta).toHaveCSS("font-size", "12px");
    await expect(meta).toHaveCSS("color", "rgb(153, 153, 153)");
    await expect(page.getByLabel("タイトル", { exact: true })).toHaveCSS("font-size", "24.5px");
    const body = page.getByLabel("本文");
    await expect(body).toHaveCSS("font-size", "17.5px");
    await expect(body).toHaveCSS("line-height", "31.5px");
    expect(await style(body, "font-family")).toMatch(/^游明朝/);
  });

  test("新しい話の画面は開いただけでは話を作らず、題名も本文も空のあいだは「保存」「公開」を押せない", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/episodes/new`);
    const bar = page.getByTestId("editor-bar");
    await expect(bar.getByText("新しいエピソードを作成")).toBeVisible();
    await expect(page.getByTestId("episode-meta")).toContainText(`${WORK_TITLE}▸2話目`);
    await waitForForm(page, "保存");
    const save = bar.getByRole("button", { name: "保存" });
    const publish = bar.getByRole("button", { name: "公開", exact: true });
    await expect(save).toBeDisabled();
    await expect(publish).toBeDisabled();
    await expect(save).toHaveCSS("color", "rgb(170, 170, 170)");

    await page.getByLabel("本文").fill("本文だけ");
    await expect(save).toBeEnabled();
    await expect(publish).toBeEnabled();
    await page.getByLabel("本文").fill("");
    await expect(save).toBeDisabled();

    await page.goto(editPath);
    await expect(page.getByTestId("episode")).toHaveCount(1);
  });

  test("新しい話の画面で題名が空のまま保存すると、話を作らず題名の欄の下にエラーが出て、本文が残る", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/episodes/new`);
    await waitForForm(page, "保存");
    await page.getByLabel("本文").fill("題名の無い本文");
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("タイトルを入力してください");
    await expect(page).toHaveURL(`${editPath}/episodes/new`);
    await expect(page.getByLabel("本文")).toHaveValue("題名の無い本文");
  });

  test("新しい話の画面で本文が空のまま公開すると、話は下書きで作られ、話の編集に公開できなかったことが出る", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, `${editPath}/episodes/new`);
    await waitForForm(page, "保存");
    await page.getByLabel("タイトル").fill("本文の無い話");
    await page.getByRole("button", { name: "公開", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${editPath}/episodes/[0-9a-f-]{36}\\?publish=failed$`));
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("下書きとして保存しましたが、公開できませんでした");
    await expect(page.getByTestId("episode-status")).toHaveText("下書き");
  });

  test("入力欄の下のエラーは、新しい作品と話の編集で同じ見た目になる", async ({ browser }) => {
    const newWork = await openAsAuthor(browser, PC, "/my/works/new");
    await waitForForm(newWork, "作品を作る");
    await newWork.getByLabel("タイトル").fill("エラーを確かめる作品");
    await newWork.getByLabel("紹介文").fill("あらすじの本文");
    await newWork.getByRole("radio", { name: "SF" }).check();
    await newWork.getByLabel("キャッチコピー").fill("あ".repeat(36));
    await newWork.getByRole("button", { name: "作品を作る" }).click();
    const workError = newWork.getByRole("main").getByRole("alert").first();
    await expect(workError).toBeVisible();

    const editor = await openAsAuthor(browser, PC, episodePath);
    await waitForForm(editor, "保存");
    await editor.getByLabel("タイトル", { exact: true }).fill("");
    await editor.getByRole("button", { name: "保存" }).click();
    const episodeError = editor.getByRole("main").getByRole("alert");
    await expect(episodeError).toHaveText("タイトルを入力してください");

    for (const property of ["color", "font-size", "margin-top"]) {
      expect(await style(episodeError, property)).toBe(await style(workError, property));
    }
    // 本文の黒(#222)と区別がつく色にする
    expect(await style(workError, "color")).not.toBe("rgb(34, 34, 34)");
  });
});

test.describe("スマホの幅(390px)", () => {
  test("ワークスペースの画面に、1 段目 34px と 2 段目のナビ 44px の帯が出て、サイドバーは出ない", async ({ browser }) => {
    for (const path of ["/my", "/my/works", "/my/works/new", "EDIT", "SETTINGS"]) {
      const page = await openAsAuthor(browser, SP, workspacePath(path));
      const banner = page.getByRole("banner");
      expect(await box(banner)).toMatchObject({ x: 0, y: 0, width: 390, height: 79 });
      await expect(page.getByTestId("workspace-page-name")).toBeHidden();

      // サイドバーのロゴは出さず、1 段目の「ワークスペース」だけが出る
      const title = banner.getByRole("link", { name: "ワークスペース" });
      await expect(title).toHaveCount(1);
      await expect(title).toHaveAttribute("href", "/my");
      expect(await box(title)).toMatchObject({ x: 0, y: 0, height: 34 });
      await expect(title).toHaveCSS("font-size", "14px");
      await expect(title).toHaveCSS("font-weight", "700");

      const nav = page.getByRole("navigation", { name: "ワークスペース" });
      await expect(nav.getByRole("link", { name: "ダッシュボード" })).toBeHidden();
      const works = nav.getByRole("link", { name: "小説" });
      expect(await box(works)).toMatchObject({ x: 0, y: 34, width: 78, height: 44 });
      await expect(works).toHaveCSS("font-size", "10px");
      await expect(works).toHaveCSS("color", path === "/my" ? "rgb(102, 102, 102)" : "rgb(0, 129, 194)");
      await page.context().close();
    }
  });

  test("アカウントのメニューに「トップ」と「ログアウト」が出る", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, "/my");
    const menuButton = page.getByRole("button", { name: "アカウントのメニュー" });
    expect(await box(menuButton)).toMatchObject({ y: 0, height: 34 });
    expect((await box(menuButton)).x + (await box(menuButton)).width).toBe(390);
    await expect(menuButton).toContainText(authorName);
    const menu = page.getByTestId("workspace-account-menu");
    await expect(menu).toBeHidden();

    await menuButton.click();
    await expect(menu.getByRole("link", { name: "トップ" })).toHaveAttribute("href", "/");
    await expect(menu.getByRole("button", { name: "ログアウト" })).toBeVisible();
    await expect(page.getByTestId("workspace-bar").getByRole("link", { name: "トップ" })).toHaveCount(1);
  });

  test("アカウントのメニューを開いたまま PC の幅に広げると、メニューは出ない", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, "/my");
    await page.getByRole("button", { name: "アカウントのメニュー" }).click();
    const menu = page.getByTestId("workspace-account-menu");
    await expect(menu).toBeVisible();

    await page.setViewportSize(PC);
    await expect(menu).toBeHidden();
    await expect(page.getByTestId("workspace-bar").getByRole("link", { name: "トップ" })).toHaveCount(1);
  });

  test("クライアントの遷移で前のページが DOM に残っても、アカウントのメニューの id は重ならない", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, "/my");
    await expect(page.getByTestId("recent-work").first()).toBeVisible();
    await page.getByRole("navigation", { name: "ワークスペース" }).getByRole("link", { name: "小説" }).click();
    await expect(page.getByTestId("my-work").first()).toBeVisible();

    const ids = await page.getByTestId("workspace-account-menu").evaluateAll((menus) => menus.map((menu) => menu.id));
    expect(new Set(ids).size).toBe(ids.length);
    await page.getByRole("button", { name: "アカウントのメニュー" }).click();
    await expect(page.getByTestId("workspace-account-menu").getByRole("link", { name: "トップ" })).toBeVisible();
  });

  test("ダッシュボードは見出しを出さず、箱は左右 16px、札は 53×16", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, "/my");
    const recent = page.getByRole("region", { name: "最近更新した小説" });
    expect(await box(recent)).toMatchObject({ x: 16, y: 96, width: 358 });
    const badge = recent.getByTestId("recent-work").first().getByText(/^(未公開|公開中)$/);
    expect(await box(badge)).toMatchObject({ x: 29, width: 53, height: 16 });
    const all = recent.getByRole("link", { name: "すべての小説を見る" });
    expect((await box(all)).height).toBe(39);
    await expect(all).toHaveCSS("font-size", "13px");
  });

  test("作品の一覧は見出しを出さず、「新しい小説を作成」は灰色で右から 10、行は札 55×16・作品名 14px・右端に開閉", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, SP, "/my/works");
    // 見出しは場所を取らないので、絞り込みの帯は上の 2 段(79)の下 1px から始まる
    const filter = page.getByRole("button", { name: "全ての小説" });
    await expect(filter).toHaveCSS("font-size", "12px");
    expect((await box(filter)).y).toBe(94);

    const create = page.getByRole("link", { name: "新しい小説を作成" });
    await expect(create).toHaveCSS("background-color", "rgb(221, 221, 221)");
    await expect(create).toHaveCSS("border", "1px solid rgb(187, 187, 187)");
    await expect(create).toHaveCSS("color", "rgb(34, 34, 34)");
    const createBox = await box(create);
    expect(createBox).toMatchObject({ y: 90, height: 30 });
    expect(createBox.x + createBox.width).toBe(390 - 10);

    const row = page.getByTestId("my-work").filter({ hasText: WORK_TITLE });
    const rowBox = await box(row);
    expect(rowBox).toMatchObject({ x: 0, width: 390, height: 71 });
    expect(await box(row.getByText("未公開", { exact: true }))).toMatchObject({ x: 14, width: 55, height: 16 });
    const title = row.getByRole("link", { name: WORK_TITLE });
    await expect(title).toHaveCSS("font-size", "14px");
    expect((await box(title)).x).toBe(83);
    const toggle = await box(row.getByRole("button", { name: "エピソードを表示" }));
    expect(toggle).toMatchObject({ width: 44, height: 45 });
    expect(toggle.x + toggle.width).toBe(390);
    await expect(row.getByRole("link", { name: "エピソードを書く" })).toBeHidden();
  });

  test("作品の管理のパンくずは 15px で、箱は横に並んで横スクロールする", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, editPath);
    await expect(
      page.getByRole("navigation", { name: "パンくずリスト" }).getByRole("link", { name: "小説" }),
    ).toHaveCSS("font-size", "15px");
    const info = await box(page.getByRole("region", { name: "小説情報" }));
    const settings = await box(page.getByRole("region", { name: "小説設定" }));
    expect(settings.y).toBe(info.y);
    expect(settings.x).toBeGreaterThan(info.x + info.width);
    await expect(page.getByRole("heading", { level: 2, name: "章とエピソード" })).toHaveCSS("font-size", "15px");
  });

  test("話の編集の帯には題名を出さず、題名と本文の欄は幅いっぱい", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, episodePath);
    const bar = page.getByTestId("editor-bar");
    expect(await box(bar)).toMatchObject({ y: 0, height: 50, width: 390 });
    await expect(bar.getByText("第1話を編集")).toBeHidden();
    const publish = await box(bar.getByRole("button", { name: "公開", exact: true }));
    expect(publish.x + publish.width).toBe(390 - 10);
    await expect(page.getByTestId("episode-meta")).toHaveCSS("font-size", "11px");
    const title = page.getByLabel("タイトル", { exact: true });
    expect(await box(title)).toMatchObject({ x: 0, width: 390 });
    await expect(title).toHaveCSS("font-size", "16.25px");
    const body = page.getByLabel("本文");
    expect(await box(body)).toMatchObject({ x: 0, width: 390 });
    await expect(body).toHaveCSS("font-size", "16px");
  });
});

test("話の編集の「非公開に戻す」は、題名と本文を送らない", async ({ browser }) => {
  const page = await openAsAuthor(browser, PC, episodePath);
  await waitForForm(page, "保存");
  await page.getByLabel("本文").fill("非公開に戻すときには送らない本文");
  await page.getByRole("button", { name: "公開", exact: true }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("公開中");

  const request = page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === episodePath);
  await page.getByRole("button", { name: "非公開に戻す" }).click();
  expect((await request).postData()).not.toContain("非公開に戻すときには送らない本文");
  await expect(page.getByTestId("episode-status")).toHaveText("下書き");
});
