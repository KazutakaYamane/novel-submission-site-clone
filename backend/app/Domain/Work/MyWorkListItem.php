<?php

namespace App\Domain\Work;

/**
 * 作者の作品の一覧の 1 件。作品の取得(MyWorkSummary)と違い、作品の行を開いたときに出す話を持つ
 */
final readonly class MyWorkListItem
{
    /**
     * @param  list<EpisodeHeadline>  $episodes  作品の管理の話の一覧と同じ position の順
     */
    public function __construct(
        public MyWorkSummary $summary,
        public array $episodes,
    ) {}
}
