<?php

namespace App\Domain\Episode;

/**
 * 本文の文字数を、カクヨムの作品の管理と同じ数え方で数える。
 * 空白と改行は数えず、ルビは親文字だけ、傍点は中の文字だけを数える。
 * 親文字とルビの範囲は frontend の lib/notation.ts の parseLine と同じ規則で決める
 */
final class CharacterCount
{
    private const int MAX_BASE_LENGTH = 20;

    private const int MAX_RUBY_LENGTH = 50;

    // 本文は最大で約 7MB あり、文字ごとの配列にするとメモリが足りない。
    // 記法の文字の位置だけを byte の位置で探す。どれも UTF-8 の先頭バイトから始まるので、多バイト文字の途中には一致しない
    private const string NOTATION_CHARS = '/\||\xEF\xBD\x9C|\xE3\x80[\x8A\x8B]/';

    private const string OPEN = '《';

    private const string CLOSE = '》';

    public static function of(string $body): int
    {
        $removed = 0;
        foreach (preg_split('/\r\n|\r|\n/', $body) ?: [] as $line) {
            $removed += self::countNotationChars($line);
        }

        return self::countVisible($body) - $removed;
    }

    private static function countVisible(string $text): int
    {
        // trim() は全角空白を除かないので、Unicode の空白(\p{Z})も空白として扱う
        return mb_strlen((string) preg_replace('/[\s\p{Z}]+/u', '', $text));
    }

    /**
     * 行のうち、記法として表示から消える文字(ルビの縦線・《》・ルビ、傍点の《《》》、エスケープの縦線)の数を返す。空白は数えない
     */
    private static function countNotationChars(string $line): int
    {
        $removed = 0;
        $pos = 0;
        // 親文字を探してよい範囲の先頭。ルビか傍点を作るたびに、その後ろへ進める
        $bufferStart = 0;
        // 縦線は《に近いものだけが親文字の始まりになるので、最後の縦線の後ろの位置だけを持つ
        $barEnd = null;
        // 縦線の後ろにある「縦線+《」の数。エスケープは 1 文字の《になるので、親文字の文字数から引く
        $escapesAfterBar = 0;
        // 閉じない《のたびに行末まで探すと行の長さの 2 乗の時間がかかるので、見つけた》・》》の位置を使い回す(-1 は行末まで無い)
        $rubyClose = -2;
        $emphasisClose = -2;

        while (preg_match(self::NOTATION_CHARS, $line, $match, PREG_OFFSET_CAPTURE, $pos) === 1) {
            [$char, $at] = $match[0];
            $charEnd = $at + strlen($char);

            if ($char === '|' || $char === '｜') {
                if (self::startsWith($line, self::OPEN, $charEnd)) {
                    // 縦線の直後の《は《という文字になり、縦線は消える
                    $removed++;
                    if ($barEnd !== null) {
                        $escapesAfterBar++;
                    }
                    $pos = $charEnd + strlen(self::OPEN);

                    continue;
                }
                $barEnd = $charEnd;
                $escapesAfterBar = 0;
                $pos = $charEnd;

                continue;
            }
            if ($char === self::CLOSE) {
                $pos = $charEnd;

                continue;
            }

            if (self::startsWith($line, self::OPEN, $charEnd)) {
                $contentStart = $charEnd + strlen(self::OPEN);
                if ($emphasisClose !== -1 && $emphasisClose < $contentStart) {
                    $emphasisClose = self::indexOf($line, self::CLOSE.self::CLOSE, $contentStart);
                }
                $barEnd = null;
                if ($emphasisClose > $contentStart) {
                    $removed += 4;
                    $pos = $bufferStart = $emphasisClose + 2 * strlen(self::CLOSE);
                } else {
                    $pos = $contentStart;
                }

                continue;
            }

            if ($rubyClose !== -1 && $rubyClose < $charEnd) {
                $rubyClose = self::indexOf($line, self::CLOSE, $charEnd);
            }
            $explicit = $barEnd !== null
                && mb_strlen(substr($line, $barEnd, $at - $barEnd)) - $escapesAfterBar <= self::MAX_BASE_LENGTH;
            // 縦線は直後の《…》にだけ効く。ルビにならなくても次の《には持ち越さない
            $barEnd = null;
            $ruby = $rubyClose === -1 ? '' : substr($line, $charEnd, $rubyClose - $charEnd);
            if (! self::isRubyLength($ruby) || (! $explicit && ! self::endsWithKanji($line, $bufferStart, $at))) {
                $pos = $charEnd;

                continue;
            }

            $removed += ($explicit ? 1 : 0) + 2 + self::countVisible($ruby);
            $pos = $bufferStart = $rubyClose + strlen(self::CLOSE);
        }

        return $removed;
    }

    private static function isRubyLength(string $ruby): bool
    {
        // UTF-8 は 1 文字が 4 バイトまでなので、上限の 4 倍を超えるバイト数なら数えずに上限を超えたとわかる
        return $ruby !== '' && strlen($ruby) <= 4 * self::MAX_RUBY_LENGTH && mb_strlen($ruby) <= self::MAX_RUBY_LENGTH;
    }

    /**
     * 自動ルビの親文字は《の直前に連続する漢字なので、親文字があるかは直前の 1 文字が漢字かでわかる
     */
    private static function endsWithKanji(string $line, int $from, int $to): bool
    {
        // 直前の 1 文字は 4 バイトまで。多バイト文字の途中から切り出さないよう、継続バイトの分だけ前に戻す
        $start = max($from, $to - 4);
        while ($start > $from && (ord($line[$start]) & 0xC0) === 0x80) {
            $start--;
        }

        // 々(U+3005)・〇(U+3007)は Script=Han だが、〆(Common)・ヶ(Katakana)は違う。カクヨムの自動ルビはこの 4 字も漢字として親文字に含める。
        // PCRE2 の \p{Han} は Script_Extensions で判定し、《・。・「も含むので、JS の \p{Script=Han} と同じ Script で判定する
        return preg_match('/(?:\p{Script=Han}|[々〆ヶ〇])\z/u', substr($line, $start, $to - $start)) === 1;
    }

    private static function startsWith(string $line, string $needle, int $offset): bool
    {
        return substr($line, $offset, strlen($needle)) === $needle;
    }

    private static function indexOf(string $line, string $needle, int $offset): int
    {
        $index = strpos($line, $needle, $offset);

        return $index === false ? -1 : $index;
    }
}
