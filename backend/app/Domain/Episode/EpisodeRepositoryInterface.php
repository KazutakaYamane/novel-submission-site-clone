<?php

namespace App\Domain\Episode;

use DateTimeImmutable;

/**
 * @phpstan-type EpisodeChanges array{
 *     title?: string,
 *     body?: string,
 * }
 */
interface EpisodeRepositoryInterface
{
    /**
     * 作品の最後の話の次の position に下書きを足す
     *
     * @return Episode|null 作品が無ければ null
     */
    public function appendDraft(string $workId, string $title, string $body): ?Episode;

    /**
     * @return Episode|null 話が無いか、別の作品の話なら null
     */
    public function findInWork(string $workId, string $episodeId): ?Episode;

    /**
     * findInWork と同じ話を返し、トランザクションが終わるまで話の行をロックする
     *
     * @return Episode|null 話が無いか、別の作品の話なら null
     */
    public function findInWorkForUpdate(string $workId, string $episodeId): ?Episode;

    /**
     * @return list<EpisodeSummary> position の順
     */
    public function listByWork(string $workId): array;

    /**
     * @return list<EpisodeSummary> 公開済みの話だけを position の順に
     */
    public function listPublishedInWork(string $workId): array;

    /**
     * @param  list<string>  $workIds
     * @return array<string, int> 作品 id => 公開済みの話の数。公開済みの話が無い作品は 0
     */
    public function countPublishedByWorks(array $workIds): array;

    /**
     * @return Episode|null 話が無いか、別の作品の話か、公開済みでなければ null
     */
    public function findPublishedInWork(string $workId, string $episodeId): ?Episode;

    /**
     * 間にある公開済みでない話は飛ばす
     *
     * @return array{previous: EpisodeSummary|null, next: EpisodeSummary|null} position の直前と直後の公開済みの話
     */
    public function findPublishedNeighbors(string $workId, int $position): array;

    /**
     * 渡した項目だけを書き換える。本文を渡すと文字数も書き換える
     *
     * @param  EpisodeChanges  $changes
     * @return Episode 書き換えた後の話。updatedAt は書き込んだ日時
     */
    public function update(Episode $episode, array $changes): Episode;

    /**
     * 話の状態と公開日時だけを書き込む
     *
     * @return Episode 書き込んだ後の話。updatedAt は書き込んだ日時
     */
    public function savePublication(Episode $episode): Episode;

    /**
     * @return DateTimeImmutable|null 作品の公開済みの話の公開日時の最大値。公開済みの話が無ければ null
     */
    public function latestPublishedAt(string $workId): ?DateTimeImmutable;
}
