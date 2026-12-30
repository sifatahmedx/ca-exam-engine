import {
  CLOUDFLARE_API_BASE_URL,
  DEFAULT_CLOUDFLARE_API_BASE_URL,
} from './api';

/**
 * Shared Course Leaderboard configuration (Cloudflare D1 + Workers API).
 *
 * Course definitions (`leaderboard_courses`) and student scores (`leaderboard_entries`)
 * live in a private Cloudflare D1 SQLite database accessed solely through the Worker
 * JSON API. Automated tests (`MODE === 'test'`) default to offline mode unless
 * `VITE_LEADERBOARD_API_URL` or `VITE_API_BASE_URL` is explicitly provided.
 */
export const DEFAULT_LEADERBOARD_API_URL = `${DEFAULT_CLOUDFLARE_API_BASE_URL}/api/leaderboard`;

const EXPLICIT_LEADERBOARD_API_URL =
  typeof import.meta.env.VITE_LEADERBOARD_API_URL === 'string'
    ? import.meta.env.VITE_LEADERBOARD_API_URL.trim()
    : '';

export const LEADERBOARD_API_URL =
  EXPLICIT_LEADERBOARD_API_URL ||
  (CLOUDFLARE_API_BASE_URL !== null
    ? `${CLOUDFLARE_API_BASE_URL}/api/leaderboard`
    : '');

/** Minimum percentage of total allocated marks required to appear on a course leaderboard. */
export const LEADERBOARD_MIN_PERCENTAGE = 33;

export interface OfficialLeaderboardCourse {
  slug: string;
  courseName: string;
  shortLabel: string;
  subject: string;
  totalMarks: number;
  officialExamCount?: number;
}

export const OFFICIAL_LEADERBOARD_COURSES: readonly OfficialLeaderboardCourse[] = [
  {
    slug: 'icab-accounting-sample',
    courseName: 'Accounting',
    shortLabel: 'Accounting',
    subject: 'Accounting',
    totalMarks: 100,
  },
  {
    slug: 'icab-assurance-sample',
    courseName: 'Assurance',
    shortLabel: 'Assurance',
    subject: 'Assurance',
    totalMarks: 100,
  },
  {
    slug: 'icab-business-and-finance-sample',
    courseName: 'Business, Technology & Finance',
    shortLabel: 'Business & Finance',
    subject: 'Business, Technology & Finance',
    totalMarks: 100,
  },
  {
    slug: 'icab-business-law-sample',
    courseName: 'Business Law',
    shortLabel: 'Business Law',
    subject: 'Law',
    totalMarks: 94,
  },
  {
    slug: 'icab-information-technology-sample',
    courseName: 'Information Technology',
    shortLabel: 'Info Tech',
    subject: 'Information Technology',
    totalMarks: 50,
  },
  {
    slug: 'icab-management-information-sample',
    courseName: 'Management Information',
    shortLabel: 'MGT',
    subject: 'Management Information',
    totalMarks: 100,
  },
  {
    slug: 'icab-principles-of-taxation-sample',
    courseName: 'Principles of Taxation',
    shortLabel: 'Taxation',
    subject: 'Principles of Taxation',
    totalMarks: 100,
  },
];

const OFFICIAL_SLUG_SET = new Set<string>(
  OFFICIAL_LEADERBOARD_COURSES.map((course) => course.slug),
);

export function isOfficialLeaderboardCourse(
  slug: string | undefined,
): slug is string {
  return typeof slug === 'string' && OFFICIAL_SLUG_SET.has(slug);
}

export function getCourseBySlug(
  slug: string | undefined,
): OfficialLeaderboardCourse | undefined {
  if (!slug) return undefined;
  return OFFICIAL_LEADERBOARD_COURSES.find((course) => course.slug === slug);
}

export function inferCourseSlugFromSubject(
  subject: string | undefined,
): string | null {
  const normalized = (subject ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!normalized) return null;
  if (normalized === 'accounting' || normalized.includes('financial accounting')) {
    return 'icab-accounting-sample';
  }
  if (normalized === 'assurance' || normalized.includes('audit')) {
    return 'icab-assurance-sample';
  }
  if (
    normalized === 'business technology and finance' ||
    normalized === 'business and finance' ||
    normalized === 'business technology finance'
  ) {
    return 'icab-business-and-finance-sample';
  }
  if (normalized === 'law' || normalized === 'business law') {
    return 'icab-business-law-sample';
  }
  if (
    normalized === 'information technology' ||
    normalized === 'info tech' ||
    normalized === 'it'
  ) {
    return 'icab-information-technology-sample';
  }
  if (normalized === 'management information' || normalized === 'mgt') {
    return 'icab-management-information-sample';
  }
  if (normalized === 'principles of taxation' || normalized === 'taxation') {
    return 'icab-principles-of-taxation-sample';
  }
  return null;
}

export const IT_COURSE_SLUG = 'icab-information-technology-sample';
export const IT_EXAM_NOTE = 'Note: The main exam will be based on 25 MCQ only.';

export function isInformationTechnologyExam(input: {
  courseSlug?: string | null;
  examSlug?: string | null;
  subjects?: string[];
  examSubject?: string | null;
}): boolean {
  if (input.courseSlug === IT_COURSE_SLUG || input.examSlug === IT_COURSE_SLUG) {
    return true;
  }
  if (inferCourseSlugFromSubject(input.examSubject ?? undefined) === IT_COURSE_SLUG) {
    return true;
  }
  if (input.subjects?.some((s) => inferCourseSlugFromSubject(s) === IT_COURSE_SLUG)) {
    return true;
  }
  return false;
}
