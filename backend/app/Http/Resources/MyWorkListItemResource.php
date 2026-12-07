<?php

namespace App\Http\Resources;

use App\Domain\Work\MyWorkListItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 作者の作品の一覧の 1 件。MyWorkSummaryResource の項目に、作品の話を足す
 *
 * @property MyWorkListItem $resource
 */
class MyWorkListItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new MyWorkSummaryResource($this->resource->summary))->toArray($request),
            // 作品の管理の話の一覧と同じ position の順
            'episodes' => EpisodeHeadlineResource::collection($this->resource->episodes),
        ];
    }
}
