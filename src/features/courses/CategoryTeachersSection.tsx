import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap, Search } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { ecoFetch } from '@/features/teacher-ecosystem/api/ecosystemClient';
import {
  LecturerCard,
  LecturerDetailModal,
  type SystemLecturerItem,
  type SystemLecturersListResponse,
} from '@/features/business/GlobalLecturersComponents';

type CategorySubCategory = {
  id: string;
  title: string;
};

export function CategoryTeachersSection({
  categoryId,
  categoryTitle,
  subCategories,
}: {
  categoryId: string;
  categoryTitle: string;
  subCategories: CategorySubCategory[];
}) {
  const [selectedLecturer, setSelectedLecturer] = useState<SystemLecturerItem | null>(null);
  const [query, setQuery] = useState('');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState('');
  const courseIds = subCategories.map((item) => item.id);
  const courseKey = courseIds.join(',');

  const { data, isLoading } = useQuery({
    queryKey: ['category-page-teachers', categoryId, courseKey],
    enabled: Boolean(categoryId || courseKey),
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set('realOnly', 'true');
      qs.set('limit', '24');
      qs.set('sort', 'featured');
      if (categoryId) qs.set('categoryId', categoryId);
      if (courseKey) qs.set('courseIds', courseKey);
      return ecoFetch<SystemLecturersListResponse>(`/teacher-ecosystem/lecturers?${qs.toString()}`);
    },
  });

  const lecturers = data?.items ?? [];
  const needle = query.trim().toLowerCase();

  const filteredLecturers = useMemo(() => {
    return lecturers.filter((lecturer) => {
      if (selectedSubCategoryId && !lecturer.supportedCourses.includes(selectedSubCategoryId)) {
        return false;
      }
      if (!needle) return true;

      const taughtTitles = lecturer.supportedCourseDetails.map((course) => course.title.toLowerCase());
      const matchingSubIds = subCategories
        .filter((sub) => sub.title.toLowerCase().includes(needle))
        .map((sub) => sub.id);
      const teachesMatchingSub = matchingSubIds.some((id) => lecturer.supportedCourses.includes(id));
      const titleMatch = taughtTitles.some((title) => title.includes(needle));
      const nameMatch = (lecturer.displayName || lecturer.fullName).toLowerCase().includes(needle);
      return teachesMatchingSub || titleMatch || nameMatch;
    });
  }, [lecturers, needle, selectedSubCategoryId, subCategories]);

  if (!categoryId && courseIds.length === 0) return null;

  return (
    <div className="mt-12 overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-md shadow-black/5">
      <div className="bg-[#11183C] px-5 py-6 text-white sm:px-8 sm:py-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-black">
          <Sparkles className="h-3.5 w-3.5" />
          TEACHERS FOR THIS CATEGORY
        </p>
        <h2 className="mt-4 text-2xl font-black leading-tight sm:text-3xl">
          Find a teacher for {categoryTitle || 'this course category'}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">
          Search a sub-category such as N5, then open the lecturer who teaches that course.
        </p>

        <label className="relative mt-5 block">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by sub-category, for example N5"
            className="h-12 w-full rounded-2xl border border-white/10 bg-white pr-4 pl-11 text-sm font-semibold text-[#11183C] outline-none placeholder:font-medium placeholder:text-slate-400"
          />
        </label>

        {subCategories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedSubCategoryId('')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                selectedSubCategoryId === ''
                  ? 'bg-[#ADFF2F] text-black'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              All sub-categories
            </button>
            {subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() =>
                  setSelectedSubCategoryId((current) => (current === sub.id ? '' : sub.id))
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  selectedSubCategoryId === sub.id
                    ? 'bg-[#ADFF2F] text-black'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {sub.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 py-6 sm:px-8">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold text-[#5A6282]">
          <GraduationCap className="h-4 w-4 text-[#0B5FFF]" />
          <span>
            {isLoading
              ? 'Loading teachers...'
              : `${filteredLecturers.length} teacher${filteredLecturers.length === 1 ? '' : 's'} found`}
          </span>
        </div>

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div className="h-56 animate-pulse rounded-3xl bg-slate-100" />
            <div className="h-56 animate-pulse rounded-3xl bg-slate-100" />
          </div>
        ) : lecturers.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-[#F6FDE8] p-6 text-sm font-semibold text-[#5A6282]">
            No teacher has added a course in this category yet.
          </div>
        ) : filteredLecturers.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-[#F6FDE8] p-6 text-sm font-semibold text-[#5A6282]">
            No teacher matches that sub-category search.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredLecturers.map((lecturer) => (
              <LecturerCard
                key={lecturer.userId}
                lecturer={lecturer}
                onViewDetails={setSelectedLecturer}
                realDataOnly
              />
            ))}
          </div>
        )}
      </div>

      <LecturerDetailModal lecturer={selectedLecturer} onClose={() => setSelectedLecturer(null)} />
    </div>
  );
}
