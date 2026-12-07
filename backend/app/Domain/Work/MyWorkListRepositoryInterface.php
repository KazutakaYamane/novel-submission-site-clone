<?php

namespace App\Domain\Work;

interface MyWorkListRepositoryInterface
{
    /**
     * @return list<MyWorkListItem> 更新日時の新しい順。同じ日時なら後に作った順
     */
    public function listByUser(string $userId): array;
}
