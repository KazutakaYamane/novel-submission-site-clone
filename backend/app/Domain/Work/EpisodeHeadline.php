<?php

namespace App\Domain\Work;

use App\Domain\Episode\EpisodeStatus;
use DateTimeImmutable;

/**
 * 作品の一覧で作品の行の下に出す話。本文は大きいので持たない
 */
final readonly class EpisodeHeadline
{
    public function __construct(
        public string $id,
        public string $title,
        public EpisodeStatus $status,
        public DateTimeImmutable $updatedAt,
    ) {}
}
