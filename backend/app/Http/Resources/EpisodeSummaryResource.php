<?php

namespace App\Http\Resources;

use App\Domain\Episode\EpisodeSummary;
use DateTimeInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property EpisodeSummary $resource
 */
class EpisodeSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'title' => $this->resource->title,
            // 空白・改行を除き、ルビは親文字だけ、傍点は中の文字だけを数えた本文の文字数
            'character_count' => $this->resource->characterCount,
            'position' => $this->resource->position,
            'status' => $this->resource->status,
            'published_at' => $this->resource->publishedAt?->format(DateTimeInterface::ATOM),
            'updated_at' => $this->resource->updatedAt->format(DateTimeInterface::ATOM),
        ];
    }
}
