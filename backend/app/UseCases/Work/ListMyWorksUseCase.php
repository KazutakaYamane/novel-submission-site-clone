<?php

namespace App\UseCases\Work;

use App\Domain\Work\MyWorkListItem;
use App\Domain\Work\MyWorkListRepositoryInterface;

final readonly class ListMyWorksUseCase
{
    public function __construct(
        private MyWorkListRepositoryInterface $works,
    ) {}

    /**
     * @return list<MyWorkListItem>
     */
    public function __invoke(string $userId): array
    {
        return $this->works->listByUser($userId);
    }
}
