import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';

export interface TeacherIssuedExamPaper {
  id: string;
  teacherId: string;
  issuedByName: string;
  paperType: string;
  subCategoryId: string;
  title: string;
  paperNumber: number;
  durationMinutes: number;
}

const PAPER_LABELS: Record<string, string> = {
  VOCABULARY: 'Vocabulary',
  GRAMMAR: 'Grammar',
  READING: 'Reading',
  LISTENING: 'Listening',
  SPOKEN: 'Spoken',
  MCQ: 'MCQ',
  WRITING: 'Writing',
};

export function useTeacherIssuedExamPapers(subCategoryId?: string) {
  return useQuery<TeacherIssuedExamPaper[]>({
    queryKey: ['catalog-teacher-exam-papers', subCategoryId ?? 'all'],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (subCategoryId) params.set('subCategoryId', subCategoryId);
      const query = params.toString();
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/teacher-exam-papers${query ? `?${query}` : ''}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      return (await res.json()) as TeacherIssuedExamPaper[];
    },
  });
}

export function TeacherIssuedExamList({
  papers,
  subCategoryId,
}: {
  papers: TeacherIssuedExamPaper[];
  subCategoryId: string;
}) {
  const items = papers.filter((paper) => paper.subCategoryId === subCategoryId);
  if (items.length === 0) return null;
  return (
    <div className="mt-3 space-y-2 rounded-2xl bg-[#F6FDE8] px-3 py-2.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">Full exams</p>
      {items.map((paper) => (
        <div key={paper.id}>
          <p className="text-[11px] font-extrabold text-[#11183C]">
            {PAPER_LABELS[paper.paperType] ?? paper.paperType} · {paper.title}
          </p>
          <p className="text-[11px] font-semibold text-slate-600">Issued by {paper.issuedByName}</p>
        </div>
      ))}
    </div>
  );
}
