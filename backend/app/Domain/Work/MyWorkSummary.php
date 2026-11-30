<?php

namespace App\Domain\Work;

use DateTimeImmutable;

/**
 * 作者が管理する作品と、その話から集計した値。作品の一覧と作品の取得で使う。
 * 集計した値は作品の不変条件ではないので Work に持たせず、読むときに集計する
 */
final readonly class MyWorkSummary
{
    /**
     * @param  int  $publishedCharacterCount  公開した話の文字数の合計
     * @param  int  $totalCharacterCount  下書きを含む全話の文字数の合計
     * @param  DateTimeImmutable  $updatedAt  作品の更新日時と、その作品の話の更新日時のうち最も新しいもの
     */
    public function __construct(
        public Work $work,
        public int $publishedEpisodeCount,
        public int $draftEpisodeCount,
        public int $publishedCharacterCount,
        public int $totalCharacterCount,
        public DateTimeImmutable $updatedAt,
    ) {}
}
