<?php

use App\Domain\Episode\EpisodeStatus;
use App\Domain\Work\EpisodeHeadline;
use App\Domain\Work\Genre;
use App\Domain\Work\MyWorkListItem;
use App\Domain\Work\MyWorkListRepositoryInterface;
use App\Domain\Work\MyWorkSummary;
use App\Domain\Work\MyWorkSummaryRepositoryInterface;
use App\Domain\Work\RatingFlag;
use App\Domain\Work\Work;
use App\Domain\Work\WorkAccessDeniedException;
use App\Domain\Work\WorkNotFoundException;
use App\Domain\Work\WorkStatus;
use App\UseCases\Work\CreateWorkUseCase;
use App\UseCases\Work\GetMyWorkUseCase;
use App\UseCases\Work\ListMyWorksUseCase;
use App\UseCases\Work\UpdateMyWorkUseCase;
use Tests\Doubles\InMemoryPublicPageCache;
use Tests\Doubles\InMemoryWorkRepository;

beforeEach(function () {
    $this->works = new InMemoryWorkRepository;

    $this->pageCache = new InMemoryPublicPageCache;

    $this->summaries = new class implements MyWorkListRepositoryInterface, MyWorkSummaryRepositoryInterface
    {
        /** @var array<string, MyWorkSummary> 作品 id => 作品と集計した値 */
        public array $rows = [];

        /** @var array<string, list<EpisodeHeadline>> 作品 id => position の順の話 */
        public array $episodes = [];

        public function listByUser(string $userId): array
        {
            $summaries = array_values(array_filter($this->rows, fn (MyWorkSummary $summary) => $summary->work->userId === $userId));
            // 本物は同じ日時なら UUIDv7 の id の降順。ここでは連番の id で代える
            usort($summaries, fn (MyWorkSummary $a, MyWorkSummary $b) => [$b->updatedAt, $b->work->id] <=> [$a->updatedAt, $a->work->id]);

            return array_map(fn (MyWorkSummary $summary) => new MyWorkListItem($summary, $this->episodes[$summary->work->id] ?? []), $summaries);
        }

        public function findSummary(string $workId): ?MyWorkSummary
        {
            return $this->rows[$workId] ?? null;
        }
    };
    $this->addSummary = fn (Work $work, string $updatedAt = '2026-10-03') => $this->summaries->rows[$work->id] = new MyWorkSummary($work, 2, 1, 5, 8, new DateTimeImmutable($updatedAt));

    $this->addWork = function (string $id, string $userId, ?DateTimeImmutable $publishedAt = null, string $createdAt = 'now'): Work {
        return $this->works->rows[$id] = new Work(
            id: $id,
            userId: $userId,
            title: '図書委員の異世界日誌',
            catchphrase: '貸出期限は守ってください',
            introduction: '本の虫が異世界の図書館で働く話。',
            genre: Genre::Fantasy,
            status: WorkStatus::Ongoing,
            ratingFlags: [RatingFlag::Violence],
            tags: ['異世界'],
            publishedAt: $publishedAt,
            lastEpisodePublishedAt: null,
            createdAt: new DateTimeImmutable($createdAt),
        );
    };
});

describe('CreateWorkUseCase', function () {
    it('ログイン中のユーザーの作品として保存する', function () {
        $work = (new CreateWorkUseCase($this->works))(
            'user-1', '図書委員の異世界日誌', null, '本の虫の話。', Genre::Fantasy, WorkStatus::Completed, [RatingFlag::Cruelty], [],
        );

        expect($this->works->rows)->toBe([$work->id => $work])
            ->and($work->userId)->toBe('user-1')
            ->and($work->status)->toBe(WorkStatus::Completed)
            ->and($work->ratingFlags)->toBe([RatingFlag::Cruelty]);
    });

    it('status を指定しなければ連載中にする', function () {
        $work = (new CreateWorkUseCase($this->works))(
            'user-1', '図書委員の異世界日誌', null, '本の虫の話。', Genre::Fantasy, null, [], [],
        );

        expect($work->status)->toBe(WorkStatus::Ongoing);
    });

    it('タグは小文字にした名前のコードポイント順で返す', function () {
        $work = (new CreateWorkUseCase($this->works))(
            'user-1', '図書委員の異世界日誌', null, '本の虫の話。', Genre::Fantasy, null, [], ['Banana', 'apple'],
        );

        expect($work->tags)->toBe(['apple', 'Banana']);
    });

    it('渡したタグを付けて保存する', function () {
        $work = (new CreateWorkUseCase($this->works))(
            'user-1', '図書委員の異世界日誌', null, '本の虫の話。', Genre::Fantasy, null, [], ['図書館', '異世界'],
        );

        expect($this->works->rows[$work->id]->tags)->toEqualCanonicalizing(['図書館', '異世界']);
    });
});

describe('ListMyWorksUseCase', function () {
    it('自分の作品だけを、話の数と更新日時をつけて更新日時の新しい順に返す', function () {
        $old = ($this->addSummary)(($this->addWork)('work-old', 'user-1', createdAt: '2026-10-02'), '2026-10-03');
        $new = ($this->addSummary)(($this->addWork)('work-new', 'user-1', createdAt: '2026-10-01'), '2026-10-04');
        ($this->addSummary)(($this->addWork)('work-other', 'user-2'), '2026-10-05');

        $items = (new ListMyWorksUseCase($this->summaries))('user-1');

        expect(array_map(fn (MyWorkListItem $item) => $item->summary, $items))->toBe([$new, $old]);
    });

    it('各作品に、その作品の話を返す', function () {
        $summary = ($this->addSummary)(($this->addWork)('work-1', 'user-1'));
        $episode = new EpisodeHeadline('episode-1', '第一話', EpisodeStatus::Draft, new DateTimeImmutable('2026-10-03'));
        $this->summaries->episodes['work-1'] = [$episode];

        expect((new ListMyWorksUseCase($this->summaries))('user-1'))
            ->toEqual([new MyWorkListItem($summary, [$episode])]);
    });
});

describe('GetMyWorkUseCase', function () {
    it('自分の作品なら、話から集計した値をつけて返す', function () {
        $summary = ($this->addSummary)(($this->addWork)('work-1', 'user-1'));

        expect((new GetMyWorkUseCase($this->summaries))('user-1', 'work-1'))->toBe($summary);
    });

    it('自分の作品なら未公開でも返す', function () {
        $summary = ($this->addSummary)(($this->addWork)('work-1', 'user-1', publishedAt: null));

        expect((new GetMyWorkUseCase($this->summaries))('user-1', 'work-1'))->toBe($summary);
    });

    it('他人の公開済みの作品なら WorkAccessDeniedException を投げる', function () {
        ($this->addSummary)(($this->addWork)('work-1', 'user-2', publishedAt: new DateTimeImmutable('2026-10-01')));

        expect(fn () => (new GetMyWorkUseCase($this->summaries))('user-1', 'work-1'))
            ->toThrow(WorkAccessDeniedException::class);
    });

    it('他人の未公開の作品なら、存在を隠して WorkNotFoundException を投げる', function () {
        ($this->addSummary)(($this->addWork)('work-1', 'user-2', publishedAt: null));

        expect(fn () => (new GetMyWorkUseCase($this->summaries))('user-1', 'work-1'))
            ->toThrow(WorkNotFoundException::class);
    });

    it('存在しない作品なら WorkNotFoundException を投げる', function () {
        expect(fn () => (new GetMyWorkUseCase($this->summaries))('user-1', 'work-1'))
            ->toThrow(WorkNotFoundException::class);
    });
});

describe('UpdateMyWorkUseCase', function () {
    it('渡した項目だけを変えて保存し、変えた作品を返す', function () {
        ($this->addWork)('work-1', 'user-1');

        $updated = (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', [
            'title' => '新しいタイトル',
            'catchphrase' => null,
            'ratingFlags' => [],
        ]);

        expect($this->works->rows['work-1'])->toEqual($updated)
            ->and($updated->title)->toBe('新しいタイトル')
            ->and($updated->catchphrase)->toBeNull()
            ->and($updated->ratingFlags)->toBe([])
            ->and($updated->introduction)->toBe('本の虫が異世界の図書館で働く話。')
            ->and($updated->genre)->toBe(Genre::Fantasy)
            ->and($updated->status)->toBe(WorkStatus::Ongoing);
    });

    it('タグを渡すと全部置き換え、渡さなければ変えない', function () {
        ($this->addWork)('work-1', 'user-1');
        $useCase = new UpdateMyWorkUseCase($this->works, $this->pageCache);

        expect($useCase('user-1', 'work-1', ['title' => '新しいタイトル'])->tags)->toBe(['異世界'])
            ->and($useCase('user-1', 'work-1', ['tags' => ['図書館', '料理']])->tags)->toEqualCanonicalizing(['図書館', '料理'])
            ->and($this->works->rows['work-1']->tags)->toEqualCanonicalizing(['図書館', '料理']);
    });

    it('公開済みの作品を変えたら、作品のページの破棄を頼む', function () {
        ($this->addWork)('work-1', 'user-1', publishedAt: new DateTimeImmutable('2026-10-01'));

        (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '新しいタイトル']);

        expect($this->pageCache->forgotten)->toBe([['work', 'work-1']]);
    });

    it('未公開の作品を変えても、破棄を頼まない', function () {
        ($this->addWork)('work-1', 'user-1', publishedAt: null);

        (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '新しいタイトル']);

        expect($this->pageCache->forgotten)->toBe([]);
    });

    it('変えられなければ、破棄を頼まない', function () {
        ($this->addWork)('work-1', 'user-2', publishedAt: new DateTimeImmutable('2026-10-01'));

        expect(fn () => (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '書き換え']))
            ->toThrow(WorkAccessDeniedException::class)
            ->and($this->pageCache->forgotten)->toBe([]);
    });

    it('他人の公開済みの作品なら WorkAccessDeniedException を投げ、変えない', function () {
        $work = ($this->addWork)('work-1', 'user-2', publishedAt: new DateTimeImmutable('2026-10-01'));

        expect(fn () => (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '書き換え']))
            ->toThrow(WorkAccessDeniedException::class)
            ->and($this->works->rows['work-1'])->toBe($work);
    });

    it('他人の未公開の作品なら WorkNotFoundException を投げ、変えない', function () {
        $work = ($this->addWork)('work-1', 'user-2', publishedAt: null);

        expect(fn () => (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '書き換え']))
            ->toThrow(WorkNotFoundException::class)
            ->and($this->works->rows['work-1'])->toBe($work);
    });

    it('存在しない作品なら WorkNotFoundException を投げる', function () {
        expect(fn () => (new UpdateMyWorkUseCase($this->works, $this->pageCache))('user-1', 'work-1', ['title' => '書き換え']))
            ->toThrow(WorkNotFoundException::class);
    });
});
