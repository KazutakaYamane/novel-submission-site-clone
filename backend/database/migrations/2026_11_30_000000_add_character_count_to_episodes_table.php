<?php

use App\Domain\Episode\CharacterCount;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('episodes', function (Blueprint $table) {
            // 本文は最大で数 MB あるので、一覧や作品の合計のたびに本文を読んで数えず、保存のときに数えて持つ
            $table->unsignedInteger('character_count')->default(0)->after('body');
        });

        // 本文は 1 話で最大約 7MB あるので、本番の memory_limit(512M)に収まるよう 10 話ずつ読んで数える。
        // updated_at は話の更新ではないので変えない
        DB::table('episodes')->select(['id', 'body'])->chunkById(10, function ($episodes) {
            foreach ($episodes as $episode) {
                DB::table('episodes')->where('id', $episode->id)->update(['character_count' => CharacterCount::of($episode->body)]);
            }
        });

        Schema::table('episodes', function (Blueprint $table) {
            // 既定値を残すと、数え忘れた書き込みが 0 文字として通るので外す
            $table->unsignedInteger('character_count')->default(null)->change();
        });
    }

    public function down(): void
    {
        Schema::table('episodes', function (Blueprint $table) {
            $table->dropColumn('character_count');
        });
    }
};
