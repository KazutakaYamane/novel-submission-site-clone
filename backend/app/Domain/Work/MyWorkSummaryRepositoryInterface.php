<?php

namespace App\Domain\Work;

interface MyWorkSummaryRepositoryInterface
{
    /**
     * @return MyWorkSummary|null 作品が無ければ null
     */
    public function findSummary(string $workId): ?MyWorkSummary;
}
