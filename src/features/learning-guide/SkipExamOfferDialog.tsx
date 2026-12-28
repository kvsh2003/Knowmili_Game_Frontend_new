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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">Skip exam</p>
        <h2 className="mt-2 text-xl font-extrabold text-[#11183C]">You can skip this step</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          If you want, skip <strong>{stepTitle}</strong> and take the skip exam. Pass {passingScore}%
          to mark this level done.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onSkipExam}
            className="rounded-xl bg-[#0B5FFF] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#094AD0]"
          >
            Do the skip exam
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-extrabold text-slate-800 hover:bg-slate-200"
          >
            Continue with the lesson
          </button>
        </div>
      </div>
    </div>
  );
}
