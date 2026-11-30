<?php

use App\Infrastructure\Eloquent\Models\EpisodeModel;
use App\Infrastructure\Eloquent\Models\UserModel;
use App\Infrastructure\Eloquent\Models\WorkModel;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->user = UserModel::factory()->create();
    $this->token = $this->user->createToken('web')->plainTextToken;
    $this->work = WorkModel::factory()->state(['user_id' => $this->user->id])->create();
    $this->createEpisode = fn (string $body) => $this->withToken($this->token)
        ->postJson("/api/my/works/{$this->work->id}/episodes", ['title' => '話', 'body' => $body])
        ->assertCreated()
        ->json('data.id');
    $this->showWork = fn () => $this->withToken($this->token)->getJson("/api/my/works/{$this->work->id}")->assertOk();
});

describe('話', function () {
    it('一覧と取得が、本文の文字数と更新日時を返す', function () {
        $this->travelTo(Carbon::parse('2026-10-21 21:48:00'));
        $id = ($this->createEpisode)("｜山《やま》の《《強調》》\n　abc def");

        $this->withToken($this->token)
            ->getJson("/api/my/works/{$this->work->id}/episodes")
            ->assertOk()
            ->assertJsonPath('data.0.character_count', 10)
            ->assertJsonPath('data.0.updated_at', '2026-10-21T21:48:00+00:00');
        $this->withToken($this->token)
            ->getJson("/api/my/works/{$this->work->id}/episodes/{$id}")
            ->assertOk()
            ->assertJsonPath('data.character_count', 10)
            ->assertJsonPath('data.updated_at', '2026-10-21T21:48:00+00:00');
    });

    it('本文を保存すると、文字数と更新日時が変わる', function () {
        $this->travelTo(Carbon::parse('2026-10-21 21:48:00'));
        $id = ($this->createEpisode)('本文');

        $this->travelTo(Carbon::parse('2026-10-22 09:00:00'));
        $this->withToken($this->token)
            ->patchJson("/api/my/works/{$this->work->id}/episodes/{$id}", ['body' => '書き直した本文'])
            ->assertOk()
            ->assertJsonPath('data.character_count', 7)
            ->assertJsonPath('data.updated_at', '2026-10-22T09:00:00+00:00');

        $this->assertDatabaseHas('episodes', ['id' => $id, 'character_count' => 7]);
        $this->withToken($this->token)
            ->getJson("/api/my/works/{$this->work->id}/episodes/{$id}")
            ->assertJsonPath('data.character_count', 7)
            ->assertJsonPath('data.updated_at', '2026-10-22T09:00:00+00:00');
    });

    it('題名だけを保存しても、文字数は変わらない', function () {
        $id = ($this->createEpisode)('本文');

        $this->withToken($this->token)
            ->patchJson("/api/my/works/{$this->work->id}/episodes/{$id}", ['title' => '新しい題名'])
            ->assertOk()
            ->assertJsonPath('data.character_count', 2);

        $this->assertDatabaseHas('episodes', ['id' => $id, 'character_count' => 2]);
    });

    it('公開・非公開に戻すと、応答の更新日時が変わる', function () {
        $this->travelTo(Carbon::parse('2026-10-21 21:48:00'));
        $id = ($this->createEpisode)('本文');

        $this->travelTo(Carbon::parse('2026-10-22 09:00:00'));
        $this->withToken($this->token)
            ->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/publish")
            ->assertOk()
            ->assertJsonPath('data.updated_at', '2026-10-22T09:00:00+00:00');

        $this->travelTo(Carbon::parse('2026-10-23 09:00:00'));
        $this->withToken($this->token)
            ->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/unpublish")
            ->assertOk()
            ->assertJsonPath('data.updated_at', '2026-10-23T09:00:00+00:00');
    });
});

describe('作品', function () {
    it('公開した話と全話の文字数の合計、話の数、更新日時を返す', function () {
        $this->travelTo(Carbon::parse('2026-10-21 21:48:00'));
        $published = ($this->createEpisode)('公開した話');
        ($this->createEpisode)('下書き');
        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$published}/publish")->assertOk();

        $this->travelTo(Carbon::parse('2026-10-22 09:00:00'));
        ($this->createEpisode)('下書き含む');

        ($this->showWork)()
            ->assertJsonPath('data.published_character_count', 5)
            ->assertJsonPath('data.total_character_count', 13)
            ->assertJsonPath('data.published_episode_count', 1)
            ->assertJsonPath('data.draft_episode_count', 2)
            ->assertJsonPath('data.updated_at', '2026-10-22T09:00:00+00:00');
    });

    it('話の数と更新日時は、作品の一覧と同じ値になる', function () {
        $id = ($this->createEpisode)('本文');
        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/publish")->assertOk();
        ($this->createEpisode)('下書き');

        $listed = $this->withToken($this->token)->getJson('/api/my/works')->assertOk()->json('data.0');
        $shown = ($this->showWork)()->json('data');

        expect([$shown['published_episode_count'], $shown['draft_episode_count'], $shown['updated_at']])
            ->toBe([$listed['published_episode_count'], $listed['draft_episode_count'], $listed['updated_at']]);
    });

    it('話の本文を保存すると、作品の文字数の合計が保存した本文の文字数に変わる', function () {
        $id = ($this->createEpisode)('本文');
        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/publish")->assertOk();

        $this->withToken($this->token)
            ->patchJson("/api/my/works/{$this->work->id}/episodes/{$id}", ['body' => '書き直した本文'])
            ->assertOk();

        ($this->showWork)()
            ->assertJsonPath('data.published_character_count', 7)
            ->assertJsonPath('data.total_character_count', 7);
    });

    it('話を公開・非公開に戻すと、公開した話の文字数の合計が変わる', function () {
        $id = ($this->createEpisode)('本文');
        ($this->showWork)()->assertJsonPath('data.published_character_count', 0);

        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/publish")->assertOk();
        ($this->showWork)()
            ->assertJsonPath('data.published_character_count', 2)
            ->assertJsonPath('data.total_character_count', 2);

        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/unpublish")->assertOk();
        ($this->showWork)()
            ->assertJsonPath('data.published_character_count', 0)
            ->assertJsonPath('data.total_character_count', 2);
    });

    it('話の無い作品は、文字数の合計と話の数が 0 になる', function () {
        ($this->showWork)()
            ->assertJsonPath('data.published_character_count', 0)
            ->assertJsonPath('data.total_character_count', 0)
            ->assertJsonPath('data.published_episode_count', 0)
            ->assertJsonPath('data.draft_episode_count', 0);
    });

    it('別の作品の話を数えない', function () {
        $other = WorkModel::factory()->state(['user_id' => $this->user->id])->create();
        EpisodeModel::factory()->state(['work_id' => $other->id, 'body' => '別の作品'])->create();

        ($this->showWork)()->assertJsonPath('data.total_character_count', 0);
    });
});

describe('公開側の API', function () {
    it('作品と話の応答の項目は変わらない', function () {
        $id = ($this->createEpisode)('本文');
        $this->withToken($this->token)->postJson("/api/my/works/{$this->work->id}/episodes/{$id}/publish")->assertOk();

        $work = $this->getJson("/api/works/{$this->work->id}")->assertOk()->json('data');
        $episode = $this->getJson("/api/works/{$this->work->id}/episodes/{$id}")->assertOk()->json('data');
        $list = $this->getJson('/api/works')->assertOk()->json('data.0');

        expect(array_keys($work))->toBe(['id', 'title', 'catchphrase', 'introduction', 'genre', 'status', 'rating_flags', 'tags', 'published_at', 'last_episode_published_at', 'author', 'episodes'])
            ->and(array_keys($work['episodes'][0]))->toBe(['id', 'title', 'position', 'published_at'])
            ->and(array_keys($episode))->toBe(['id', 'title', 'body', 'position', 'published_at', 'work', 'previous', 'next'])
            ->and(array_keys($list))->toBe(['id', 'title', 'catchphrase', 'genre', 'status', 'published_episode_count', 'last_episode_published_at', 'author']);
    });
});
