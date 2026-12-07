import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "./dashboard";

const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (request.cookies.has(name) ? { name, value: request.cookies.get(name) } : undefined),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const me = {
  data: { id: "u1", name: "山田太郎", email: "taro@example.com", created_at: "2026-10-21T00:00:00+00:00" },
};

function work(n: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `0192f0a0-0000-7000-8000-00000000000${n}`,
    title: `作品${n}`,
    catchphrase: null,
    introduction: "",
    genre: "sf",
    status: "ongoing",
    rating_flags: [],
    tags: [],
    published_at: null,
    created_at: "2026-10-01T00:00:00+00:00",
    published_episode_count: 0,
    draft_episode_count: 0,
    published_character_count: 0,
    total_character_count: 0,
    updated_at: "2026-10-09T03:00:00+00:00",
    episodes: [],
    ...overrides,
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

function respond(works: unknown[]) {
  fetchMock.mockImplementation(async (url: string) =>
    Response.json(url.endsWith("/api/me") ? me : { data: works }),
  );
}

async function render(): Promise<string> {
  return renderToStaticMarkup(await Dashboard());
}

const text = (html: string) => html.replace(/<[^>]+>/g, "");

beforeEach(() => {
  request.cookies = new Map([["auth_token", "1|abc"]]);
  vi.stubEnv("INTERNAL_API_URL", "http://nginx:8080");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Dashboard", () => {
  it("見出しに作者名を入れる", async () => {
    respond([]);
    const html = await render();
    expect(html).toMatch(/<h1[^>]*>山田太郎さんのダッシュボード<\/h1>/);
  });

  it("最近更新した小説に、API が返した順で先頭の 5 件を並べる", async () => {
    respond([1, 2, 3, 4, 5, 6].map((n) => work(n)));
    const html = await render();
    const titles = [...html.matchAll(/作品(\d)/g)].map(([, n]) => n);
    expect(titles).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("行に札・公開と下書きを合わせた話数・作品の管理へのリンク・更新日を出す", async () => {
    respond([
      work(1, {
        published_at: "2026-10-02T00:00:00+00:00",
        published_episode_count: 2,
        draft_episode_count: 1,
        updated_at: "2026-10-09T16:00:00+00:00",
      }),
      work(2),
    ]);
    const html = await render();
    const [first, second] = html.split('data-testid="recent-work"').slice(1);
    expect(text(`<${first}`)).toContain("公開中");
    expect(text(`<${first}`)).toContain("3話");
    expect(first).toContain('href="/my/works/0192f0a0-0000-7000-8000-000000000001"');
    // 日本時間の日付で出す(UTC の 16:00 は翌日の 1:00)
    expect(first).toContain('<time dateTime="2026-10-09T16:00:00+00:00">2026年10月10日</time>');
    expect(text(`<${second}`)).toContain("未公開");
    expect(text(`<${second}`)).toContain("0話");
  });

  it("作品が無いときは、空のときの文を出す", async () => {
    respond([]);
    const html = await render();
    expect(html).not.toContain('data-testid="recent-work"');
    expect(text(html)).toContain("まだ小説はありません");
  });

  it("箱の下に作品の一覧へのリンクを出す", async () => {
    respond([work(1)]);
    const html = await render();
    expect(html).toMatch(/<a[^>]*href="\/my\/works"[^>]*>すべての小説を見る/);
  });

  it("cookie が無ければ /login へリダイレクトする", async () => {
    request.cookies = new Map();
    fetchMock.mockResolvedValue(Response.json({ message: "Unauthenticated." }, { status: 401 }));
    await expect(Dashboard()).rejects.toThrow("REDIRECT:/login");
  });

  it("期限切れの cookie なら /session-expired へリダイレクトする", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "Unauthenticated." }, { status: 401 }));
    await expect(Dashboard()).rejects.toThrow("REDIRECT:/session-expired");
  });
});
