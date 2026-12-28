export interface CourseContentSection {
  id: string;
  title: string;
  content: string;
  japaneseText?: string;
  keyPoints: string[];
}

export interface CourseContentImportResult {
  title: string;
  introduction: string;
  sections: CourseContentSection[];
  errors: string[];
}

export const SAMPLE_COURSE_CONTENT_JSON = {
  title: 'Logistics Warehouse Course Content',
  introduction: 'This course teaches the daily work, safety, and Japanese used in a warehouse.',
  sections: [
    {
      title: 'Warehouse safety',
      content: 'You will learn how to work safely, wear the right gear, and follow warehouse rules.',
      japaneseText: '倉庫の安全',
      keyPoints: ['Safety gear', 'Emergency exits', 'Lifting rules'],
    },
    {
      title: 'Picking and packing',
      content: 'You will learn how to pick items, check labels, and pack orders correctly.',
      japaneseText: 'ピッキングと梱包',
      keyPoints: ['Read the pick list', 'Check the item code', 'Pack without damage'],
    },
  ],
};

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeSection(raw: Record<string, unknown>, index: number): CourseContentSection {
  return {
    id: String(raw.id ?? `section-${Date.now()}-${index}`),
    title: String(raw.title ?? raw.heading ?? '').trim(),
    content: String(raw.content ?? raw.body ?? raw.text ?? '').trim(),
    japaneseText: String(raw.japaneseText ?? raw.japanese ?? '').trim(),
    keyPoints: asStringArray(raw.keyPoints ?? raw.points),
  };
}

export function parseCourseContentJson(text: string): CourseContentImportResult {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { title: '', introduction: '', sections: [], errors: ['JSON is not valid.'] };
  }

  const root = Array.isArray(parsed)
    ? { sections: parsed }
    : parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;

  if (!root) {
    return {
      title: '',
      introduction: '',
      sections: [],
      errors: ['Use an array of sections, or { "title", "introduction", "sections": [ ... ] }.'],
    };
  }

  const rawSections = Array.isArray(root.sections)
    ? root.sections
    : Array.isArray(root.content)
      ? root.content
      : [];

  if (rawSections.length === 0) {
    errors.push('Add at least one section in the JSON.');
  }

  const sections = rawSections.map((item, index) => {
    const section = normalizeSection(
      item && typeof item === 'object' ? (item as Record<string, unknown>) : { content: String(item ?? '') },
      index,
    );
    if (!section.title) errors.push(`Section ${index + 1} needs a title.`);
    if (!section.content) errors.push(`Section ${index + 1} needs content.`);
    return section;
  });

  return {
    title: String(root.title ?? '').trim(),
    introduction: String(root.introduction ?? root.summary ?? '').trim(),
    sections,
    errors,
  };
}

export function downloadSampleCourseContentJson() {
  const blob = new Blob([JSON.stringify(SAMPLE_COURSE_CONTENT_JSON, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'course-content-sample.json';
  link.click();
  URL.revokeObjectURL(url);
}
