import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  TheoryRichContentRenderer,
  type TheoryDocumentRecord,
} from '@/features/admin-theory/theoryDocShared';
import { markLocalPathNodeCompleted } from '@/features/learning-guide/learningPathShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  findPathCourseIdForTheory,
  useFreeCoursePathLock,
} from '@/features/learning-guide/freeCoursePathLock';
import { LearningPathLockScreen } from '@/features/learning-guide/LearningPathLockScreen';
import { SkipExamOfferDialog } from '@/features/learning-guide/SkipExamOfferDialog';
import { useSkipExamOffer } from '@/features/learning-guide/useSkipExamOffer';

export function StudentTheoryLessonPage() {
  const { theoryId = '', userId: routeUserId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const authUser = useAuthStore((s) => s.user);
  const uid = authUser?.id ?? routeUserId ?? 'guest';

  const subCategoryId = searchParams.get('subCategoryId') ?? '';
  const [pathCourseId, setPathCourseId] = useState(subCategoryId);
  const { data: pathLock } = useFreeCoursePathLock(uid, pathCourseId);
  const skipOffer = useSkipExamOffer({
    userId: uid === 'guest' ? '' : uid,
    subCategoryId: pathCourseId,
    nodeId: searchParams.get('nodeId') ?? '',
    theoryId,
    enabled: Boolean(uid && uid !== 'guest' && pathCourseId && theoryId),
  });

  useEffect(() => {
    let cancelled = false;
    void findPathCourseIdForTheory(theoryId, subCategoryId).then((courseId) => {
      if (!cancelled) setPathCourseId(courseId);
    });
    return () => {
      cancelled = true;
    };
  }, [subCategoryId, theoryId]);
  const nodeId = searchParams.get('nodeId') ?? '';
  const stepNum = searchParams.get('level') ?? '';
  const xpReward = Math.max(5, Number(searchParams.get('xp')) || 15);

  const { data: theories = [], isLoading } = useQuery<TheoryDocumentRecord[]>({
    queryKey: ['catalog-theory-options'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/theory`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as TheoryDocumentRecord[];
    },
  });

  const theory = useMemo(
    () => theories.find((t) => t.id === theoryId) ?? null,
    [theories, theoryId],
  );

  const backGuideUrl = useMemo(() => {
    const effectiveUid = authUser?.id ?? routeUserId;
    if (effectiveUid) {
      return subCategoryId
        ? `/${effectiveUid}/dashboard/guide?subCategoryId=${encodeURIComponent(subCategoryId)}`
        : `/${effectiveUid}/dashboard/guide`;
    }
    return '/theory';
  }, [authUser?.id, routeUserId, subCategoryId]);

  const handleCompleteTheory = () => {
    markLocalPathNodeCompleted(uid, nodeId || `theory:${theoryId}`, subCategoryId || undefined);
    void navigate(backGuideUrl);
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-bold text-slate-500">
        Loading theory lesson...
      </div>
    );
  }

  if (
    authUser?.role !== 'ADMIN' &&
    pathLock?.sequentialRequired &&
    pathLock.path &&
    !pathLock.isTheoryUnlocked(theoryId)
  ) {
    return <LearningPathLockScreen lock={pathLock} />;
  }

  if (!theory) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-16 text-center">
        <h1 className="text-xl font-extrabold text-[#11183C]">Theory Lesson Not Found</h1>
        <Button asChild className="rounded-xl bg-black text-xs font-bold text-white">
          <Link to={backGuideUrl}>Back to Learning Guide</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white pb-20">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-10 sm:px-6">
        <div className="rounded-3xl bg-black p-6 text-white shadow-lg">
          <Link
            to={backGuideUrl}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white/80 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Learning Guide</span>
          </Link>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-extrabold uppercase">
              <BookOpen className="h-3 w-3" />
              {stepNum ? `Step ${stepNum} • ` : ''}
              {theory.subCategoryTitle || theory.categoryTitle || theory.category || 'Theory Guide'}
            </span>
            <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[10px] font-extrabold text-black">
              +{xpReward} XP
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-extrabold">{theory.title}</h1>
          {theory.summary && <p className="mt-1.5 text-xs text-white/80">{theory.summary}</p>}
        </div>

        <div className="space-y-5 rounded-3xl border border-slate-200/85 bg-white p-6 shadow-sm sm:p-10">
          <TheoryRichContentRenderer
            documentHtml={theory.documentHtml}
            blocks={theory.blocks}
            summary={theory.summary}
          />

          <div className="flex items-center justify-end border-t border-slate-100 pt-5">
            <Button
              type="button"
              onClick={handleCompleteTheory}
              className="h-11 rounded-2xl bg-black px-6 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              <span>Complete Theory Step (+{xpReward} XP)</span>
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <SkipExamOfferDialog
        open={skipOffer.open}
        stepTitle={skipOffer.node?.title || theory?.title || 'this level'}
        passingScore={skipOffer.skipNode?.passingScore ?? 60}
        onSkipExam={() => {
          if (!skipOffer.node || !pathCourseId) return;
          void navigate(
            `/${uid}/learning-path/skip/${encodeURIComponent(pathCourseId)}/${encodeURIComponent(skipOffer.node.id)}`,
          );
        }}
        onContinue={skipOffer.continueLesson}
      />
    </div>
  );
}
