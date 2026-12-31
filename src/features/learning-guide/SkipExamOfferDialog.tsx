import { createPortal } from 'react-dom';

interface SkipExamOfferDialogProps {
  open: boolean;
  stepTitle: string;
  passingScore: number;
  onSkipExam: () => void;
  onContinue: () => void;
}

export function SkipExamOfferDialog({
  open,
  stepTitle,
  passingScore,
  onSkipExam,
  onContinue,
}: SkipExamOfferDialogProps) {
  if (!open) return null;

  const dialog = (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center">
      <div className="w-full max-w-md rounded-[26px] border border-black/[0.06] bg-white p-6 shadow-2xl">
        <p className="text-[11px] font-bold tracking-wider text-amber-500 uppercase">Skip exam</p>
        <h2 className="mt-2 text-xl font-black text-[#111111]">You can skip this step</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          If you want, skip <strong>{stepTitle}</strong> and take the skip exam. Pass {passingScore}
          % to mark this level done.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onSkipExam}
            className="rounded-full bg-[#111111] px-4 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-neutral-800"
          >
            Do the skip exam
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="rounded-full bg-[#F4F4F7] px-4 py-3 text-sm font-extrabold text-[#111111] hover:bg-black/10"
          >
            Continue with the lesson
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
}
