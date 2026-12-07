import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EpisodeEditor } from "@/components/episode-editor/episode-editor";
import { getMyWork } from "@/lib/api/my-works";

type Props = PageProps<"/my/works/[workId]/episodes/new">;

// 本家と同じく、開いただけでは話を作らない。最初の「保存」で作り、作った話の編集へ移る
export default function NewEpisodePage({ params }: Props) {
  return (
    <main>
      <Suspense fallback={<p>読み込み中…</p>}>
        <NewEpisode params={params} />
      </Suspense>
    </main>
  );
}

async function NewEpisode({ params }: Pick<Props, "params">) {
  const { workId } = await params;
  const work = await getMyWork(workId);
  // 他人の作品も、存在しない作品と同じく 404 にする
  if (!work) notFound();
  const position = work.publishedEpisodeCount + work.draftEpisodeCount + 1;
  return <EpisodeEditor workId={workId} workTitle={work.title} position={position} episode={null} />;
}
