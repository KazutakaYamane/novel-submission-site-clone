<?php

namespace App\Http\Resources;

use App\Domain\Work\MyWorkSummary;
use DateTimeInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 作者が管理する作品。WorkResource の項目に、作品の話から集計した話の数・文字数・更新日時を足す
 *
 * @property MyWorkSummary $resource
 */
class MyWorkSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new WorkResource($this->resource->work))->toArray($request),
            'published_episode_count' => $this->resource->publishedEpisodeCount,
            'draft_episode_count' => $this->resource->draftEpisodeCount,
            // 公開した話の文字数の合計
            'published_character_count' => $this->resource->publishedCharacterCount,
            // 下書きを含む全話の文字数の合計
            'total_character_count' => $this->resource->totalCharacterCount,
            // 作品の更新日時と、その作品の話の更新日時のうち最も新しいもの
            'updated_at' => $this->resource->updatedAt->format(DateTimeInterface::ATOM),
        ];
    }
}
