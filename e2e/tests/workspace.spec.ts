import { expect, test, type Browser, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { createWork, startDemoAuthor, waitForForm } from "./helpers";

// 本家のワークスペース(ダッシュボード・作品の一覧・作品の管理・話の編集)の computed style と画像から読んだ寸法と比べる。PC は 1280×800、スマホは 390×844
const PC = { width: 1280, height: 800 };
const SP = { width: 390, height: 844 };

let storageState: BrowserContextOptions["storageState"];
let editPath: string;
let episodePath: string;
let authorName: string;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  authorName = await startDemoAuthor(page);
  editPath = await createWork(page, "ワークスペースを確かめる作品");
  await waitForForm(page, "話を追加");
  await page.getByLabel("話のタイトル").fill("第1話");
  await page.getByRole("button", { name: "話を追加" }).click();
  await expect(page).toHaveURL(new RegExp(`${editPath}/episodes/[0-9a-f-]{36}$`));
  episodePath = new URL(page.url()).pathname;
  storageState = await context.storageState();
  await context.close();
});

async function openAsAuthor(browser: Browser, viewport: typeof PC, path: string): Promise<Page> {
  const context = await browser.newContext({ storageState, viewport });
  const page = await context.newPage();
  await page.goto(path);
  return page;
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
    for (const path of ["/my", "/my/works", "/my/works/new", "EDIT"]) {
      const page = await openAsAuthor(browser, PC, path === "EDIT" ? editPath : path);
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
      { path: "/my/works/new", title: "新しい作品", current: "小説", ariaCurrent: "true" },
      { path: "EDIT", title: "ワークスペースを確かめる作品", current: "小説", ariaCurrent: "true" },
    ];
    for (const { path, title, current, ariaCurrent } of cases) {
      const page = await openAsAuthor(browser, PC, path === "EDIT" ? editPath : path);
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

  test("作品の一覧は幅 800px の中央寄せで、右端から 10px に灰色の「新しい作品を書く」、行は高さ 60px", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, "/my/works");
    const create = page.getByRole("link", { name: "新しい作品を書く" });
    await expect(create).toHaveCSS("background-color", "rgb(221, 221, 221)");
    await expect(create).toHaveCSS("border", "1px solid rgb(187, 187, 187)");
    const createBox = await box(create);
    expect(createBox.height).toBe(30);
    // サイドバーの右(200〜1280)の中央: 200 + (1080 + 800) / 2 - 10
    expect(createBox.x + createBox.width).toBe(1130);

    const row = page.getByTestId("my-work").first();
    expect(await box(row)).toMatchObject({ x: 340, width: 800, height: 60 });
    const badge = row.getByText("未公開");
    expect(await box(badge)).toMatchObject({ width: 55, height: 16 });
    await expect(badge).toHaveCSS("background-color", "rgb(234, 213, 181)");
  });

  test("作品の管理は幅 768px の中央寄せで、パンくずと「小説設定」の箱がある", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, editPath);
    const breadcrumb = page.getByRole("navigation", { name: "パンくずリスト" });
    await expect(breadcrumb.getByRole("link", { name: "作品の管理" })).toHaveAttribute("href", "/my/works");
    await expect(breadcrumb).toContainText("ワークスペースを確かめる作品");

    const settings = page.getByRole("region", { name: "小説設定" });
    // 200 + (1080 - 768) / 2
    expect(await box(settings)).toMatchObject({ x: 356, width: 768 });
    const heading = settings.getByRole("heading", { name: "小説設定" });
    expect((await box(heading)).height).toBe(31);
    await expect(heading).toHaveCSS("background-color", "rgb(242, 241, 240)");
    await expect(settings.getByLabel("タイトル")).toHaveValue("ワークスペースを確かめる作品");
  });

  test("作品の管理の話の行は高さ 51px で、札・題名・「編集」のリンクが並び、「話を追加」は塗りのボタン", async ({
    browser,
  }) => {
    const page = await openAsAuthor(browser, PC, editPath);
    const add = page.getByRole("button", { name: "話を追加" });
    await expect(add).toHaveCSS("background-color", "rgb(75, 170, 224)");
    await expect(add).toHaveCSS("border", "1px solid rgb(9, 144, 204)");
    expect((await box(add)).height).toBe(30);

    const row = page.getByTestId("episode").first();
    expect((await box(row)).height).toBe(51);
    const badge = row.getByText("下書き");
    expect(await box(badge)).toMatchObject({ width: 55, height: 16 });
    await expect(badge).toHaveCSS("background-color", "rgb(238, 238, 238)");
    await expect(badge).toHaveCSS("color", "rgb(153, 153, 153)");
    const edit = row.getByRole("link", { name: "第1話を編集" });
    await expect(edit).toHaveAttribute("href", episodePath);
    await expect(edit).toHaveText("編集");
    await expect(edit).toHaveCSS("color", "rgb(9, 144, 204)");
    await expect(edit).toHaveCSS("font-size", "12px");
  });

  test("新しい作品は「小説設定」の箱の中のフォームで作り、「作品を作る」は塗りのボタン", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, "/my/works/new");
    const settings = page.getByRole("region", { name: "小説設定" });
    expect(await box(settings)).toMatchObject({ x: 356, width: 768 });
    const submit = settings.getByRole("button", { name: "作品を作る" });
    await expect(submit).toHaveCSS("background-color", "rgb(75, 170, 224)");
    expect((await box(submit)).height).toBe(30);
  });

  test("話の編集は上に高さ 50px の帯を固定し、戻るリンク・題名・「下書き保存」「公開」を並べる", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, episodePath);
    await expect(page.getByRole("banner")).toHaveCount(0);
    const bar = page.getByTestId("editor-bar");
    await expect(bar).toHaveCSS("position", "fixed");
    expect(await box(bar)).toMatchObject({ y: 0, height: 50, width: 1280 });
    await expect(bar).toHaveCSS("border-bottom", "1px solid rgb(229, 229, 229)");
    await expect(bar.getByRole("link", { name: "作品の管理に戻る" })).toHaveAttribute("href", editPath);
    await expect(bar.getByText("第1話を編集")).toHaveCSS("font-size", "13px");

    const publish = bar.getByRole("button", { name: "公開" });
    await expect(publish).toHaveCSS("background-color", "rgb(75, 170, 224)");
    const publishBox = await box(publish);
    expect(publishBox.height).toBe(30);
    expect(publishBox.x + publishBox.width).toBe(1280 - 9);
    const save = bar.getByRole("button", { name: "下書き保存" });
    await expect(save).toHaveCSS("background-color", "rgb(221, 221, 221)");
    const saveBox = await box(save);
    expect(saveBox.height).toBe(30);
    expect(saveBox.x + saveBox.width).toBeLessThanOrEqual(publishBox.x);
  });

  test("話の編集の本文の列は幅 665px の中央寄せで、題名は 16px、本文は明朝体", async ({ browser }) => {
    const page = await openAsAuthor(browser, PC, episodePath);
    const body = page.getByLabel("本文");
    // (1280 - 665) / 2
    expect(await box(body)).toMatchObject({ x: 307.5, width: 665 });
    expect(await style(body, "font-family")).toMatch(/^游明朝/);
    await expect(page.getByLabel("タイトル", { exact: true })).toHaveCSS("font-size", "16px");
  });

  test("入力欄の下のエラーは、新しい作品と話の編集で同じ見た目になる", async ({ browser }) => {
    const newWork = await openAsAuthor(browser, PC, "/my/works/new");
    await waitForForm(newWork, "作品を作る");
    await newWork.getByRole("button", { name: "作品を作る" }).click();
    const workError = newWork.getByRole("main").getByRole("alert").first();
    await expect(workError).toBeVisible();

    const editor = await openAsAuthor(browser, PC, episodePath);
    await waitForForm(editor, "下書き保存");
    await editor.getByLabel("タイトル", { exact: true }).fill("");
    await editor.getByRole("button", { name: "下書き保存" }).click();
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
    for (const path of ["/my", "/my/works", "/my/works/new", "EDIT"]) {
      const page = await openAsAuthor(browser, SP, path === "EDIT" ? editPath : path);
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

  test("作品の一覧は幅いっぱいで、行は高さ 70px、「新しい作品を書く」は右端から 6px", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, "/my/works");
    expect(await box(page.getByTestId("my-work").first())).toMatchObject({ x: 0, width: 390, height: 70 });
    const create = await box(page.getByRole("link", { name: "新しい作品を書く" }));
    expect(create.x + create.width).toBe(390 - 6);
  });

  test("作品の管理の中身は左右 12px の余白に入る", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, editPath);
    expect(await box(page.getByRole("region", { name: "小説設定" }))).toMatchObject({ x: 12, width: 390 - 24 });
  });

  test("話の編集の帯には題名を出さず、本文の列は左右 16px の余白に入る", async ({ browser }) => {
    const page = await openAsAuthor(browser, SP, episodePath);
    const bar = page.getByTestId("editor-bar");
    expect(await box(bar)).toMatchObject({ y: 0, height: 50, width: 390 });
    await expect(bar.getByText("第1話を編集")).toBeHidden();
    expect(await box(page.getByLabel("本文"))).toMatchObject({ x: 16, width: 390 - 32 });
  });
});

test("話の編集の「非公開に戻す」は、題名と本文を送らない", async ({ browser }) => {
  const page = await openAsAuthor(browser, PC, episodePath);
  await waitForForm(page, "下書き保存");
  await page.getByLabel("本文").fill("非公開に戻すときには送らない本文");
  await page.getByRole("button", { name: "公開" }).click();
  await expect(page.getByTestId("episode-status")).toHaveText("公開中");

  const request = page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === episodePath);
  await page.getByRole("button", { name: "非公開に戻す" }).click();
  expect((await request).postData()).not.toContain("非公開に戻すときには送らない本文");
  await expect(page.getByTestId("episode-status")).toHaveText("下書き");
});
