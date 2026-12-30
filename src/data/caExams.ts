import { parseExamJson, validateExamData } from '../domain/parser';
import type { ParseExamResult } from '../domain/types';

export interface CAExamMeta {
  slug: string;
  label: string;
  subjectGroup: string;
  subjects: string[];
  questionCount?: number;
  totalMarks?: number;
  durationMinutes?: number;
  exhibitCount?: number;
  keyStatus?: 'official' | 'unofficial-ai';
}

export interface CAExamRegistry {
  exams: readonly CAExamMeta[];
  loadCAExam: (slug: string) => Promise<ParseExamResult>;
}

interface StaticExamCatalogEntry {
  label: string;
  subjectGroup: string;
  subjects: string[];
  questionCount: number;
  totalMarks: number;
  durationMinutes: number;
  exhibitCount: number;
  keyStatus: 'official' | 'unofficial-ai';
}

const KNOWN_CA_CATALOG: Record<string, StaticExamCatalogEntry> = {
  'icab-assurance-sample': {
    label: 'Assurance Level 1',
    subjectGroup: 'Assurance',
    subjects: ['Assurance'],
    questionCount: 50,
    totalMarks: 100,
    durationMinutes: 90,
    exhibitCount: 0,
    keyStatus: 'unofficial-ai',
  },
  'icab-business-and-finance-sample': {
    label: 'BTF Level 1',
    subjectGroup: 'Business, Technology & Finance',
    subjects: ['Business, Technology & Finance'],
    questionCount: 50,
    totalMarks: 100,
    durationMinutes: 90,
    exhibitCount: 0,
    keyStatus: 'unofficial-ai',
  },
  'icab-information-technology-sample': {
    label: 'Information Technology Introductory Exam',
    subjectGroup: 'Information Technology',
    subjects: ['Information Technology'],
    questionCount: 50,
    totalMarks: 50,
    durationMinutes: 60,
    exhibitCount: 0,
    keyStatus: 'unofficial-ai',
  },
  'icab-business-law-sample': {
    label: 'ICAB Certificate Level Business Law Sample Paper',
    subjectGroup: 'Law',
    subjects: ['Law'],
    questionCount: 47,
    totalMarks: 94,
    durationMinutes: 60,
    exhibitCount: 0,
    keyStatus: 'unofficial-ai',
  },
  'icab-management-information-sample': {
    label: 'ICAB Certificate Level Management Information Sample Paper',
    subjectGroup: 'Management Information',
    subjects: ['Management Information'],
    questionCount: 33,
    totalMarks: 100,
    durationMinutes: 90,
    exhibitCount: 1,
    keyStatus: 'unofficial-ai',
  },
  'icab-principles-of-taxation-sample': {
    label: 'ICAB Certificate Level Principles of Taxation Sample Paper',
    subjectGroup: 'Principles of Taxation',
    subjects: ['Principles of Taxation'],
    questionCount: 42,
    totalMarks: 100,
    durationMinutes: 90,
    exhibitCount: 0,
    keyStatus: 'unofficial-ai',
  },
};

const SUBJECT_ORDER: Record<string, number> = {
  Accounting: 0,
  Assurance: 1,
  'Business, Technology & Finance': 2,
  'Information Technology': 3,
  Law: 4,
  'Management Information': 5,
  'Principles of Taxation': 6,
};

function extractSlugFromPath(modulePath: string): string {
  const filename = modulePath.split('/').pop() ?? modulePath;
  return filename.replace(/\.json$/i, '');
}

function inferSubjectGroup(slug: string): string {
  const lower = slug.toLowerCase();
  if (lower.includes('accounting')) return 'Accounting';
  if (lower.includes('assurance')) return 'Assurance';
  if (/(?:^|[-_])law(?:$|[-_])/.test(lower) || lower.includes('business-law')) {
    return 'Law';
  }
  if (lower.includes('business') || lower.includes('finance')) {
    return 'Business, Technology & Finance';
  }
  if (
    lower.includes('information-technology') ||
    /(?:^|[-_])it(?:$|[-_])/.test(lower)
  ) {
    return 'Information Technology';
  }
  if (
    lower.includes('management-information') ||
    /(?:^|[-_])mi(?:$|[-_])/.test(lower)
  ) {
    return 'Management Information';
  }
  if (lower.includes('tax')) return 'Principles of Taxation';
  return 'Other';
}

function formatSlugLabel(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((token) => {
      const lower = token.toLowerCase();
      if (lower === 'icab') return 'ICAB';
      if (lower === 'icaew') return 'ICAEW';
      if (lower === 'ca') return 'CA';
      if (lower === 'it') return 'IT';
      if (lower === 'bf') return 'B&F';
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function compareCAExams(a: CAExamMeta, b: CAExamMeta): number {
  const rankA = SUBJECT_ORDER[a.subjectGroup] ?? 99;
  const rankB = SUBJECT_ORDER[b.subjectGroup] ?? 99;
  if (rankA !== rankB) return rankA - rankB;
  if (a.subjectGroup !== b.subjectGroup) {
    return a.subjectGroup.localeCompare(b.subjectGroup);
  }
  return a.slug.localeCompare(b.slug, undefined, { numeric: true });
}

export function createCAExamRegistry(
  loaders: Record<string, () => Promise<unknown>>,
): CAExamRegistry {
  const loaderBySlug = new Map<string, () => Promise<unknown>>();
  const metas: CAExamMeta[] = [];

  for (const [modulePath, loader] of Object.entries(loaders)) {
    const slug = extractSlugFromPath(modulePath);
    if (!slug || loaderBySlug.has(slug)) continue;
    loaderBySlug.set(slug, loader);

    const known = KNOWN_CA_CATALOG[slug];
    if (known) {
      metas.push({
        slug,
        label: known.label,
        subjectGroup: known.subjectGroup,
        subjects: known.subjects,
        questionCount: known.questionCount,
        totalMarks: known.totalMarks,
        durationMinutes: known.durationMinutes,
        exhibitCount: known.exhibitCount,
        keyStatus: known.keyStatus,
      });
    } else {
      const inferredGroup = inferSubjectGroup(slug);
      metas.push({
        slug,
        label: formatSlugLabel(slug),
        subjectGroup: inferredGroup,
        subjects: [inferredGroup],
      });
    }
  }

  metas.sort(compareCAExams);

  const parsedCache = new Map<string, Promise<ParseExamResult>>();

  async function loadCAExamUncached(slug: string): Promise<ParseExamResult> {
    const loader = loaderBySlug.get(slug);
    if (!loader) {
      return {
        ok: false,
        issues: [
          {
            path: 'root',
            message: `CA Exam "${slug}" was not found.`,
          },
        ],
      };
    }

    let raw: unknown;
    try {
      raw = await loader();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        issues: [
          {
            path: 'root',
            message: `Failed to load CA Exam "${slug}": ${detail}`,
          },
        ],
      };
    }

    if (typeof raw === 'string') {
      return parseExamJson(raw);
    }

    if (
      typeof raw === 'object' &&
      raw !== null &&
      'default' in raw &&
      typeof (raw as { default: unknown }).default === 'string'
    ) {
      return parseExamJson((raw as { default: string }).default);
    }

    if (typeof raw === 'object' && raw !== null && 'default' in raw) {
      return validateExamData((raw as { default: unknown }).default);
    }

    return validateExamData(raw);
  }

  async function loadCAExam(slug: string): Promise<ParseExamResult> {
    const cached = parsedCache.get(slug);
    if (cached) {
      return cached;
    }

    const promise = loadCAExamUncached(slug).then((result) => {
      if (!result.ok) {
        parsedCache.delete(slug);
      }
      return result;
    });
    parsedCache.set(slug, promise);
    return promise;
  }

  return {
    exams: metas,
    loadCAExam,
  };
}

const discoveredExamLoaders = import.meta.glob('./exams/*.json', {
  query: '?raw',
  import: 'default',
});

const defaultRegistry = createCAExamRegistry(discoveredExamLoaders);

export const CA_EXAMS: readonly CAExamMeta[] = defaultRegistry.exams;

export function getCAExams(): readonly CAExamMeta[] {
  return defaultRegistry.exams;
}

export async function loadCAExam(slug: string): Promise<ParseExamResult> {
  return defaultRegistry.loadCAExam(slug);
}
