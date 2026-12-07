import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMyEpisode } from "@/lib/api/my-episodes";
import { getMyWork } from "@/lib/api/my-works";
import { EpisodeEditor } from "@/components/episode-editor/episode-editor";

type Props = PageProps<"/my/works/[workId]/episodes/[episodeId]">;

// 本家と同じく、ワークスペースの帯の代わりにエディタの帯(episode-editor.tsx)だけを出す全画面のエディタ
export default function EditEpisodePage({ params, searchParams }: Props) {
  return (
    <main>
      <Suspense fallback={<p>読み込み中…</p>}>
        <EditEpisode params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EditEpisode({ params, searchParams }: Props) {
  const [{ workId, episodeId }, query] = await Promise.all([params, searchParams]);
  const [work, episode] = await Promise.all([getMyWork(workId), getMyEpisode(workId, episodeId)]);
  if (!work || !episode) notFound();
  return (
    <EpisodeEditor
      workId={workId}
      workTitle={work.title}
      position={episode.position}
      episode={episode}
      // 新しい話の画面で「公開」を押し、話は作れたが公開できなかったとき(episode-editor/actions.ts)
      publishFailed={query.publish === "failed"}
    />
  );
}
