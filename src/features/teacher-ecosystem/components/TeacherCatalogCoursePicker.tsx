import { useMemo, useState } from 'react';
import { Check, GraduationCap, Search } from 'lucide-react';

export type TeacherCatalogSubCategory = {
  id: string;
  title: string;
  description: string;
  badgeLabel: string;
  level: string;
};

export type TeacherCatalogCategory = {
  id: string;
  title: string;
  description: string;
  countryCode: string;
  language: string;
  subCategories: TeacherCatalogSubCategory[];
};

export type TeacherTeachingCatalog = {
  languages: Array<{ id: string; name: string }>;
  countries: Array<{
    code: string;
    name: string;
    nativeName: string;
    flagEmoji: string;
  }>;
  categories: TeacherCatalogCategory[];
  teachingLanguages: string[];
  teachingCountryCodes: string[];
  teachingAllCountries: boolean;
  selectedCourseIds: string[];
};

type TeacherCatalogCoursePickerProps = {
  catalog: TeacherTeachingCatalog;
  addedIds: string[];
  savingScope?: boolean;
  addingCourseId?: string | null;
  onSaveScope: (scope: {
    languages: string[];
    countryCodes: string[];
    allCountries: boolean;
  }) => Promise<void> | void;
  onAddCourse: (courseId: string) => Promise<void> | void;
  onConfigureCourse?: (course: TeacherCatalogSubCategory, category: TeacherCatalogCategory) => void;
};

export function TeacherCatalogCoursePicker({
  catalog,
  addedIds,
  savingScope = false,
  addingCourseId = null,
  onSaveScope,
  onAddCourse,
  onConfigureCourse,
}: TeacherCatalogCoursePickerProps) {
  const savedLanguages = catalog.teachingLanguages.filter((language) =>
    catalog.languages.some((item) => item.name === language),
  );
  const [languages, setLanguages] = useState<string[]>(
    savedLanguages.length > 0 ? savedLanguages : catalog.languages.slice(0, 1).map((item) => item.name),
  );
  const [allCountries, setAllCountries] = useState(catalog.teachingAllCountries);
  const [countryCodes, setCountryCodes] = useState<string[]>(
    catalog.teachingAllCountries
      ? catalog.countries.map((country) => country.code)
      : catalog.teachingCountryCodes,
  );
  const [step, setStep] = useState<'scope' | 'category' | 'courses'>(
    savedLanguages.length > 0 && (catalog.teachingAllCountries || catalog.teachingCountryCodes.length > 0)
      ? 'category'
      : 'scope',
  );
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const selectedCountries = allCountries
    ? catalog.countries.map((country) => country.code)
    : countryCodes;

  const visibleCategories = useMemo(() => {
    return catalog.categories.filter((category) => {
      const languageOk = languages.includes(category.language);
      const countryOk = allCountries || selectedCountries.includes(category.countryCode);
      return languageOk && countryOk;
    });
  }, [allCountries, catalog.categories, languages, selectedCountries]);

  const selectedCategory = visibleCategories.find((category) => category.id === categoryId) ?? null;
  const visibleCourses = useMemo(() => {
    const courses = selectedCategory?.subCategories ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return courses;
    return courses.filter((course) =>
      [course.title, course.description, course.badgeLabel, course.level]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [query, selectedCategory]);

  const addedCourses = catalog.categories.flatMap((category) =>
    category.subCategories
      .filter((course) => addedIds.includes(course.id))
      .map((course) => ({ ...course, categoryTitle: category.title, countryCode: category.countryCode })),
  );

  const toggleLanguage = (language: string) => {
    setLanguages((current) =>
      current.includes(language) ? current.filter((item) => item !== language) : [...current, language],
    );
  };

  const toggleCountry = (code: string) => {
    if (allCountries) {
      setAllCountries(false);
      setCountryCodes([code]);
      return;
    }
    setCountryCodes((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );
  };

  return (
    <div className="space-y-5">
      {addedCourses.length > 0 && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
          <h2 className="text-sm font-extrabold">Courses you already teach</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {addedCourses.map((course) => (
              <span
                key={course.id}
                className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-emerald-800 dark:bg-slate-900 dark:text-emerald-200"
              >
                {course.title} · {course.categoryTitle}
              </span>
            ))}
          </div>
        </div>
      )}

      {step === 'scope' && (
        <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-sm font-extrabold">1. Language and countries</h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose the language you want to teach, then the countries or all countries.
            </p>
          </div>

          <div>
            <p className="text-xs font-extrabold text-slate-600">Target language</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {catalog.languages.map((language) => {
                const active = languages.includes(language.name);
                return (
                  <button
                    key={language.id}
                    type="button"
                    onClick={() => toggleLanguage(language.name)}
                    className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${
                      active ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {language.name}
                  </button>
                );
              })}
            </div>
            {catalog.languages.length === 0 && (
              <p className="mt-2 text-xs font-semibold text-slate-500">
                No published teaching language is available yet.
              </p>
            )}
          </div>

          <div>
            <p className="text-xs font-extrabold text-slate-600">Countries</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setAllCountries(true);
                  setCountryCodes(catalog.countries.map((country) => country.code));
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${
                  allCountries ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'
                }`}
              >
                All countries
              </button>
              {catalog.countries.map((country) => {
                const active = !allCountries && countryCodes.includes(country.code);
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => toggleCountry(country.code)}
                    className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${
                      active ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {country.flagEmoji} {country.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={savingScope || languages.length === 0 || (!allCountries && countryCodes.length === 0)}
            onClick={() => {
              void Promise.resolve(
                onSaveScope({
                  languages,
                  countryCodes: selectedCountries,
                  allCountries,
                }),
              ).then(() => {
                setCategoryId(null);
                setStep('category');
              });
            }}
            className="rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            {savingScope ? 'Saving...' : 'Continue to categories'}
          </button>
        </div>
      )}

      {step === 'category' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold">2. Main course category</h2>
              <p className="mt-1 text-xs text-slate-500">
                {languages.join(', ')} · {allCountries ? 'All countries' : selectedCountries.join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('scope')}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-extrabold"
            >
              Change language or countries
            </button>
          </div>

          {visibleCategories.length === 0 ? (
            <p className="text-xs font-semibold text-slate-500">
              No published course category matches that language and country selection.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    setCategoryId(category.id);
                    setQuery('');
                    setStep('courses');
                  }}
                  className="rounded-3xl border border-slate-200 bg-white p-4 text-left dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-[10px] font-extrabold tracking-wide text-slate-500">
                    {category.language} · {category.countryCode}
                  </p>
                  <p className="mt-1 text-sm font-extrabold">{category.title}</p>
                  <p className="mt-2 text-xs text-slate-500">{category.description}</p>
                  <p className="mt-3 text-[11px] font-bold text-slate-500">
                    {category.subCategories.length} course
                    {category.subCategories.length === 1 ? '' : 's'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 'courses' && selectedCategory && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold">3. Sub-categories</h2>
              <p className="mt-1 text-xs text-slate-500">{selectedCategory.title}</p>
            </div>
            <button
              type="button"
              onClick={() => setStep('category')}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-extrabold"
            >
              Back to categories
            </button>
          </div>

          <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses in this category"
              className="h-11 w-full bg-transparent text-sm outline-none"
            />
          </label>

          {visibleCourses.length === 0 ? (
            <p className="text-xs font-semibold text-slate-500">
              No published course matches that search.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {visibleCourses.map((course) => {
                const added = addedIds.includes(course.id);
                return (
                  <div
                    key={course.id}
                    className={`rounded-3xl border p-5 ${
                      added
                        ? 'border-emerald-300 bg-white dark:border-emerald-800 dark:bg-slate-900'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-700">
                        {selectedCategory.countryCode}
                        {course.badgeLabel ? ` · ${course.badgeLabel}` : ''}
                      </span>
                      {added && (
                        <span className="rounded-full bg-black p-1 text-[#ADFF2F]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 flex items-center gap-2 text-base font-extrabold">
                      <GraduationCap className="h-4 w-4 text-emerald-600" />
                      {course.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-500">{course.description}</p>
                    <button
                      type="button"
                      disabled={addingCourseId === course.id}
                      onClick={() => {
                        if (added && onConfigureCourse) {
                          onConfigureCourse(course, selectedCategory);
                          return;
                        }
                        if (!added) void onAddCourse(course.id);
                      }}
                      className="mt-4 rounded-full bg-black px-3.5 py-1.5 text-[11px] font-extrabold text-[#ADFF2F] disabled:opacity-40"
                    >
                      {added ? (onConfigureCourse ? 'Configure' : 'Added') : 'Add subject'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
