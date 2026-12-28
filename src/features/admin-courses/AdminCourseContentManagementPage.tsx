import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JsonFileFormatButton } from '@/components/admin/JsonFileFormatButton';
import { env } from '@/config/env';
import {
  SAMPLE_COURSE_CONTENT_JSON,
  downloadSampleCourseContentJson,
  parseCourseContentJson,
  type CourseContentSection,
} from './adminCourseContentImport';
import { COURSE_CONTENT_JSON_FORMAT } from './adminJsonFileFormats';

interface CountryOption {
  id: string;
  code: string;
  name: string;
  flagEmoji?: string;
  status: string;
  displayOrder?: number;
}

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  status: string;
}

interface CategoryPageRecord {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{
    id: string;
    title: string;
    badgeLabel: string;
    ctaLink?: string;
    accentColor: string;
  }>;
}

interface CourseContentRecord {
  id: string;
  countryCode: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  title: string;
  introduction: string;
  status: string;
  sections: CourseContentSection[];
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

function emptySection(): CourseContentSection {
  return {
    id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: '',
    content: '',
    japaneseText: '',
    keyPoints: [''],
  };
}

function normalizeSection(raw: Partial<CourseContentSection> | Record<string, unknown>, index: number): CourseContentSection {
  const keyPoints = Array.isArray(raw.keyPoints)
    ? raw.keyPoints.map((item) => String(item ?? ''))
    : [''];
  return {
    id: String(raw.id ?? `section-${Date.now()}-${index}`),
    title: String(raw.title ?? ''),
    content: String(raw.content ?? ''),
    japaneseText: String(raw.japaneseText ?? ''),
    keyPoints: keyPoints.length > 0 ? keyPoints : [''],
  };
}

export function AdminCourseContentManagementPage() {
  const queryClient = useQueryClient();
  const loadedKeyRef = useRef('');

  const { data: countries = [] } = useQuery<CountryOption[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryOption[];
    },
  });

  const { data: courseCategories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageRecord[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageRecord[];
    },
  });

  const [selectedCountryCode, setSelectedCountryCode] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSubCatId, setSelectedSubCatId] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [sections, setSections] = useState<CourseContentSection[]>([emptySection()]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importReplaceExisting, setImportReplaceExisting] = useState(true);
  const [importPending, setImportPending] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [jsonCodeOpen, setJsonCodeOpen] = useState(false);
  const [jsonCodeText, setJsonCodeText] = useState('');
  const [jsonCodeErrors, setJsonCodeErrors] = useState<string[]>([]);
  const [drivePath, setDrivePath] = useState('');
  const [savedDrivePath, setSavedDrivePath] = useState('');
  const [drivePathEditing, setDrivePathEditing] = useState(true);
  const [jsonSaveFileName, setJsonSaveFileName] = useState('');
  const [driveSavePending, setDriveSavePending] = useState(false);

  const publishedCountries = useMemo(
    () =>
      countries
        .filter((country) => String(country.status ?? '').toUpperCase() === 'PUBLISHED')
        .slice()
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name)),
    [countries],
  );

  const publishedCategories = useMemo(
    () =>
      courseCategories.filter((category) => String(category.status ?? '').toUpperCase() === 'PUBLISHED'),
    [courseCategories],
  );

  const selectedCountry = useMemo(
    () =>
      publishedCountries.find(
        (country) => country.code.toUpperCase() === selectedCountryCode.toUpperCase(),
      ) ?? null,
    [publishedCountries, selectedCountryCode],
  );

  const categoriesForCountry = useMemo(
    () =>
      publishedCategories.filter(
        (category) =>
          String(category.countryCode ?? 'JP').toUpperCase() === selectedCountryCode.toUpperCase(),
      ),
    [publishedCategories, selectedCountryCode],
  );

  const selectedCategory = useMemo(
    () => categoriesForCountry.find((category) => category.id === selectedCategoryId) ?? null,
    [categoriesForCountry, selectedCategoryId],
  );

  const subCategoriesForCategory = useMemo(() => {
    if (!selectedCategory) return [];
    const targetRoute = normalizeRoute(selectedCategory.ctaLink);
    const matchedPage = categoryPages.find(
      (page) =>
        page.categoryId === selectedCategory.id ||
        (targetRoute && normalizeRoute(page.targetRoute) === targetRoute),
    );
    return (matchedPage?.subCategories ?? []).filter((sub) => sub.id && sub.title);
  }, [categoryPages, selectedCategory]);

  const selectedSubCat = useMemo(
    () => subCategoriesForCategory.find((sub) => sub.id === selectedSubCatId) ?? null,
    [selectedSubCatId, subCategoriesForCategory],
  );

  const contentQuery = useQuery<CourseContentRecord>({
    queryKey: ['admin-course-contents', selectedCountryCode, selectedCategoryId, selectedSubCatId],
    enabled: Boolean(selectedCountryCode && selectedCategoryId && selectedSubCatId),
    queryFn: async () => {
      const params = new URLSearchParams({
        countryCode: selectedCountryCode,
        categoryId: selectedCategoryId,
        subCategoryId: selectedSubCatId,
      });
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-contents?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load course content.');
      return (await res.json()) as CourseContentRecord;
    },
  });

  useEffect(() => {
    void fetch(`${env.VITE_API_BASE_URL}/admin/course-content-json-drive`)
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { drivePath?: string };
        const nextPath = String(data.drivePath ?? '').trim();
        setSavedDrivePath(nextPath);
        setDrivePath(nextPath);
        setDrivePathEditing(!nextPath);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!jsonCodeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setJsonCodeOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [jsonCodeOpen]);

  useEffect(() => {
    if (!selectedSubCatId) {
      loadedKeyRef.current = '';
      return;
    }
    if (!contentQuery.isFetched || contentQuery.isLoading) return;
    const loadKey = `${selectedCountryCode}:${selectedCategoryId}:${selectedSubCatId}`;
    if (loadedKeyRef.current === loadKey) return;
    loadedKeyRef.current = loadKey;
    const saved = contentQuery.data;
    if (saved?.id) {
      setBookTitle(saved.title || selectedSubCat?.title || '');
      setIntroduction(saved.introduction ?? '');
      setStatus(saved.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
      const loaded = (saved.sections ?? []).map((section, index) => normalizeSection(section, index));
      setSections(loaded.length > 0 ? loaded : [emptySection()]);
      return;
    }
    setBookTitle(selectedSubCat ? `${selectedSubCat.title} Course Content` : '');
    setIntroduction('');
    setStatus('PUBLISHED');
    setSections([emptySection()]);
  }, [
    contentQuery.data,
    contentQuery.isFetched,
    contentQuery.isLoading,
    selectedCategoryId,
    selectedCountryCode,
    selectedSubCat,
    selectedSubCatId,
  ]);

  const resetEditor = () => {
    loadedKeyRef.current = '';
    setBookTitle('');
    setIntroduction('');
    setStatus('PUBLISHED');
    setSections([emptySection()]);
    setSavedNotice(null);
    setSaveError(null);
    setImportErrors([]);
    setJsonCodeErrors([]);
  };

  const persistContent = async (nextSections: CourseContentSection[], nextTitle = bookTitle, nextIntro = introduction) => {
    if (!selectedCountry) throw new Error('Please select a Country first.');
    if (!selectedCategory) throw new Error('Please select a Course first.');
    if (!selectedSubCat) throw new Error('Please select a Course sub-category first.');
    if (!nextTitle.trim()) throw new Error('Course content title is required.');

    const prepared = nextSections
      .map((section, index) => normalizeSection(section, index))
      .map((section) => ({
        ...section,
        title: section.title.trim(),
        content: section.content.trim(),
        japaneseText: (section.japaneseText ?? '').trim(),
        keyPoints: section.keyPoints.map((item) => item.trim()).filter(Boolean),
      }))
      .filter((section) => section.title || section.content);

    if (prepared.length === 0) {
      throw new Error('Add at least one content section.');
    }
    for (const [index, section] of prepared.entries()) {
      if (!section.title) throw new Error(`Section ${index + 1} needs a title.`);
      if (!section.content) throw new Error(`Section ${index + 1} needs content.`);
    }

    const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-contents`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        countryCode: selectedCountry.code,
        categoryId: selectedCategory.id,
        categoryTitle: selectedCategory.title,
        subCategoryId: selectedSubCat.id,
        subCategoryTitle: selectedSubCat.title,
        title: nextTitle.trim(),
        introduction: nextIntro.trim(),
        status,
        sections: prepared,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || 'Could not save this course content.');
    }
    const saved = (await res.json()) as CourseContentRecord;
    loadedKeyRef.current = `${selectedCountry.code}:${selectedCategory.id}:${selectedSubCat.id}`;
    setBookTitle(saved.title);
    setIntroduction(saved.introduction ?? '');
    setSections(prepared);
    setSavedNotice(
      `Saved ${selectedSubCat.title} course content (${prepared.length} section${prepared.length === 1 ? '' : 's'}).`,
    );
    await queryClient.invalidateQueries({ queryKey: ['admin-course-contents'] });
    return saved;
  };

  const saveMutation = useMutation({
    mutationFn: async () => persistContent(sections),
    onError: (error: Error) => setSaveError(error.message),
    onSuccess: () => setSaveError(null),
  });

  const updateSection = (id: string, patch: Partial<CourseContentSection>) => {
    setSections((current) => current.map((section) => (section.id === id ? { ...section, ...patch } : section)));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    setSections((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  const persistDrivePath = async (nextPath: string) => {
    const trimmed = nextPath.trim();
    if (trimmed.length < 3) {
      setSaveError('Please enter a Google Drive path.');
      return false;
    }
    setDriveSavePending(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-content-json-drive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drivePath: trimmed }),
      });
      if (!res.ok) {
        const message = await res.text().catch(() => '');
        throw new Error(message || 'Could not save the Google Drive path.');
      }
      const data = (await res.json()) as { drivePath?: string };
      const stored = String(data.drivePath ?? trimmed).trim();
      setSavedDrivePath(stored);
      setDrivePath(stored);
      setDrivePathEditing(false);
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save the Google Drive path.');
      return false;
    } finally {
      setDriveSavePending(false);
    }
  };

  const saveImportedJsonToDrive = async (text: string, sourceLabel: string) => {
    const nextPath = (drivePathEditing ? drivePath : savedDrivePath || drivePath).trim();
    const fileName =
      jsonSaveFileName.trim() ||
      (sourceLabel.toLowerCase().endsWith('.json') ? sourceLabel : `${sourceLabel || 'course-content'}.json`);
    if (!nextPath) {
      return ' Add a Google Drive path to save this JSON file.';
    }
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(fileName);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-content-json-drive/save-file`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drivePath: nextPath,
          fileName,
          jsonText: text,
        }),
      });
      if (!res.ok) {
        const message = await res.text().catch(() => '');
        throw new Error(message || 'Could not save the JSON file to Google Drive.');
      }
      const data = (await res.json()) as { fileName?: string; drivePath?: string };
      if (data.drivePath) {
        setSavedDrivePath(data.drivePath);
        setDrivePath(data.drivePath);
        setDrivePathEditing(false);
      }
      return ` JSON saved as ${data.fileName ?? fileName}.`;
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Course content was imported, but the JSON file could not be saved to Google Drive.',
      );
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const applyImportedJson = async (text: string, sourceLabel: string) => {
    if (!selectedSubCat) {
      setSaveError('Please select a Course sub-category first.');
      return false;
    }
    setImportFileName(sourceLabel);
    setImportErrors([]);
    setJsonCodeErrors([]);
    setSaveError(null);
    setSavedNotice(null);
    setImportPending(true);
    try {
      const parsed = parseCourseContentJson(text);
      if (parsed.errors.length > 0) {
        setImportErrors(parsed.errors.slice(0, 20));
        setJsonCodeErrors(parsed.errors.slice(0, 20));
        setSaveError('JSON import failed. Fix the listed issues and try again.');
        return false;
      }
      const imported = parsed.sections.map((section, index) => normalizeSection(section, index));
      const currentFilled = sections.filter((section) => section.title.trim() || section.content.trim());
      const next = importReplaceExisting ? imported : [...currentFilled, ...imported];
      const nextTitle = parsed.title || bookTitle || `${selectedSubCat.title} Course Content`;
      const nextIntro = parsed.introduction || introduction;
      setBookTitle(nextTitle);
      setIntroduction(nextIntro);
      setSections(next.length > 0 ? next : [emptySection()]);
      await persistContent(next, nextTitle, nextIntro);
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setSavedNotice(
        `Imported ${imported.length} section${imported.length === 1 ? '' : 's'} from ${sourceLabel}.${driveNotice}`,
      );
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not import that JSON.');
      return false;
    } finally {
      setImportPending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-3 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Course Content Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Select a country, course, and sub-category, then write the full course content like a book,
            one section after another. You can also upload a JSON file, paste JSON code, or save the
            JSON through a Google Drive path.
          </p>
        </div>
        {selectedSubCat && (
          <Button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="h-10 rounded-xl bg-black px-4 text-xs font-extrabold text-white"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving content...' : 'Save course content'}
          </Button>
        )}
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}
      {saveError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
          1. Select Country, Course &amp; Sub-Category
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-700">Country</span>
            <select
              value={selectedCountryCode}
              onChange={(event) => {
                setSelectedCountryCode(event.target.value);
                setSelectedCategoryId('');
                setSelectedSubCatId('');
                resetEditor();
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Country --</option>
              {publishedCountries.map((country) => (
                <option key={country.id} value={country.code}>
                  {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </label>

          {selectedCountry && (
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Course</span>
              <select
                value={selectedCategoryId}
                onChange={(event) => {
                  setSelectedCategoryId(event.target.value);
                  setSelectedSubCatId('');
                  resetEditor();
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Course --</option>
                {categoriesForCountry.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          {selectedCategory && (
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Sub-category</span>
              <select
                value={selectedSubCatId}
                onChange={(event) => {
                  setSelectedSubCatId(event.target.value);
                  resetEditor();
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Sub-Category --</option>
                {subCategoriesForCategory.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {selectedSubCat && (
        <>
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                2. Course book details
              </h2>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">
                Content title <span className="text-rose-600">*</span>
              </span>
              <input
                value={bookTitle}
                onChange={(event) => setBookTitle(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-black"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Introduction</span>
              <textarea
                value={introduction}
                onChange={(event) => setIntroduction(event.target.value)}
                rows={3}
                placeholder="What this course teaches, from start to finish."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-black"
              />
            </label>
            <label className="block max-w-xs">
              <span className="text-xs font-bold text-slate-700">Status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value === 'DRAFT' ? 'DRAFT' : 'PUBLISHED')}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </label>
          </div>

          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                  Bulk Import Course Content from JSON
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Upload a JSON file or paste JSON code. The sections appear automatically, one after
                  another.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setJsonCodeErrors([]);
                    setJsonCodeOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F]"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  JSON code
                </button>
                <button
                  type="button"
                  onClick={() => downloadSampleCourseContentJson()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download sample JSON
                </button>
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Google Drive path</span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={drivePath}
                    disabled={!drivePathEditing || driveSavePending}
                    onChange={(event) => setDrivePath(event.target.value)}
                    placeholder="Paste Google Drive folder path or folder link"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black disabled:bg-slate-100"
                  />
                  {drivePathEditing ? (
                    <button
                      type="button"
                      onClick={() => void persistDrivePath(drivePath)}
                      disabled={driveSavePending || drivePath.trim().length < 3}
                      className="shrink-0 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F] disabled:opacity-50"
                    >
                      Save path
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDrivePathEditing(true)}
                      className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
                    >
                      Change
                    </button>
                  )}
                </div>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">JSON file name</span>
                <input
                  type="text"
                  value={jsonSaveFileName}
                  onChange={(event) => setJsonSaveFileName(event.target.value)}
                  placeholder={`${selectedSubCat.title.replace(/\s+/g, '_')}_Course_Content.json`}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black"
                />
              </label>
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
              <div className="block">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">JSON file</span>
                  <JsonFileFormatButton
                    title="Course content JSON file format"
                    hint="Copy this format, write the course sections, then upload the JSON file."
                    formatJson={COURSE_CONTENT_JSON_FORMAT}
                  />
                </div>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={importPending}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (!file) return;
                    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
                    void file.text().then(async (text) => {
                      setJsonCodeText(text);
                      setJsonCodeOpen(true);
                      await applyImportedJson(text, file.name);
                    });
                  }}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#ADFF2F]"
                />
              </div>
              <label className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={importReplaceExisting}
                  onChange={(event) => setImportReplaceExisting(event.target.checked)}
                />
                Replace current sections
              </label>
            </div>
            {importErrors.length > 0 && (
              <ul className="space-y-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
                {importErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
              <Upload className="h-3.5 w-3.5" />
              Import saves the full book to this sub-category automatically.
              {importFileName ? ` Last file: ${importFileName}.` : ''}
            </div>
          </div>

          <div className="space-y-5 rounded-[28px] border border-slate-200 bg-[#F8FAF7] p-4 shadow-sm sm:p-6 lg:p-8">
            <div className="px-1 sm:px-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                3. Course content sections
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">
                Write what this course teaches, one section after another, like pages in a book.
              </p>
            </div>

            {sections.map((section, index) => (
              <div
                key={section.id}
                className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-black text-xs font-black text-[#ADFF2F]">
                      {index + 1}
                    </span>
                    <p className="text-sm font-extrabold text-slate-900">Section {index + 1}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveSection(index, -1)}
                      disabled={index === 0}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 disabled:opacity-40"
                      aria-label={`Move section ${index + 1} up`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(index, 1)}
                      disabled={index === sections.length - 1}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 disabled:opacity-40"
                      aria-label={`Move section ${index + 1} down`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSections((current) => [
                          ...current,
                          {
                            ...section,
                            id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            keyPoints: [...section.keyPoints],
                          },
                        ])
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSections((current) => {
                          const next = current.filter((item) => item.id !== section.id);
                          return next.length > 0 ? next : [emptySection()];
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Section title <span className="text-rose-600">*</span>
                  </span>
                  <input
                    value={section.title}
                    onChange={(event) => updateSection(section.id, { title: event.target.value })}
                    placeholder="Warehouse safety"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-black"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Japanese / display text (optional)</span>
                  <input
                    value={section.japaneseText ?? ''}
                    onChange={(event) => updateSection(section.id, { japaneseText: event.target.value })}
                    placeholder="倉庫の安全"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    What you learn in this section <span className="text-rose-600">*</span>
                  </span>
                  <textarea
                    value={section.content}
                    onChange={(event) => updateSection(section.id, { content: event.target.value })}
                    rows={5}
                    placeholder="Write the course content for this section."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-black"
                  />
                </label>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Key points</span>
                    <button
                      type="button"
                      onClick={() => updateSection(section.id, { keyPoints: [...section.keyPoints, ''] })}
                      className="text-xs font-bold text-black hover:underline"
                    >
                      + Add key point
                    </button>
                  </div>
                  {section.keyPoints.map((point, pointIndex) => (
                    <input
                      key={`${section.id}-point-${pointIndex}`}
                      value={point}
                      onChange={(event) => {
                        const nextPoints = [...section.keyPoints];
                        nextPoints[pointIndex] = event.target.value;
                        updateSection(section.id, { keyPoints: nextPoints });
                      }}
                      placeholder={`Key point ${pointIndex + 1}`}
                      className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                    />
                  ))}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setSections((current) => [...current, emptySection()])}
              className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-800 hover:border-black"
            >
              <Plus className="h-4 w-4" />
              Add section
            </button>
          </div>
        </>
      )}

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-content-json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="course-content-json-code-title" className="text-sm font-extrabold text-slate-900">
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Paste the full course content JSON, then Save and Run. The sections appear automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJsonCodeOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close JSON code"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              value={jsonCodeText}
              onChange={(event) => setJsonCodeText(event.target.value)}
              placeholder='Paste JSON here, for example { "title": "...", "sections": [ ... ] }'
              spellCheck={false}
              className="mt-4 min-h-[320px] max-h-[50vh] w-full flex-1 resize-y overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs outline-none focus:border-black"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={importReplaceExisting}
                  onChange={(event) => setImportReplaceExisting(event.target.checked)}
                />
                Replace current sections
              </label>
              <button
                type="button"
                onClick={() => setJsonCodeText(JSON.stringify(SAMPLE_COURSE_CONTENT_JSON, null, 2))}
                className="text-xs font-bold text-slate-600 hover:text-black"
              >
                Insert sample JSON
              </button>
            </div>
            {jsonCodeErrors.length > 0 && (
              <ul className="mt-3 space-y-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
                {jsonCodeErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setJsonCodeOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void applyImportedJson(jsonCodeText, 'JSON code').then((ok) => {
                    if (ok) setJsonCodeOpen(false);
                  });
                }}
                disabled={importPending || !jsonCodeText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {importPending ? 'Running…' : 'Save and Run'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
