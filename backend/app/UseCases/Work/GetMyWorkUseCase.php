<?php

namespace App\UseCases\Work;

use App\Domain\Work\MyWorkSummary;
use App\Domain\Work\MyWorkSummaryRepositoryInterface;
use App\Domain\Work\WorkAccessDeniedException;
use App\Domain\Work\WorkNotFoundException;

final readonly class GetMyWorkUseCase
{
    public function __construct(
        private MyWorkSummaryRepositoryInterface $summaries,
    ) {}

    /**
     * @throws WorkNotFoundException
     * @throws WorkAccessDeniedException
     */
    public function __invoke(string $userId, string $workId): MyWorkSummary
    {
        $summary = $this->summaries->findSummary($workId) ?? throw new WorkNotFoundException;
        $summary->work->assertEditableBy($userId);

        return $summary;
    }
}
