import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FreeCoursePathLock } from './freeCoursePathLock';

export function LearningPathLockScreen({
  lock,
  title = 'Follow the learning path in order',
}: {
  lock: FreeCoursePathLock;
  title?: string;
}) {
  const nextTitle = lock.nextNode?.title || 'the next step';
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-[28px] bg-white p-8 shadow-md shadow-black/5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6FDE8]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[#11183C]">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          Free plan students complete this course in learning path order. Finish{' '}
          <strong>{nextTitle}</strong> before opening a later step.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-full bg-black px-5 text-sm font-extrabold text-[#ADFF2F]">
            <Link to={lock.guideUrl}>Open learning path</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
