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

export const LEADERBOARD_API_URL = (
  import.meta.env.VITE_LEADERBOARD_API_URL ??
  (CLOUDFLARE_API_BASE_URL ? `${CLOUDFLARE_API_BASE_URL}/api/leaderboard` : '')
).trim();

/** Minimum percentage of total allocated marks required to appear on a course leaderboard. */
export const LEADERBOARD_MIN_PERCENTAGE = 33;

export interface OfficialLeaderboardCourse {
  slug: string;
  courseName: string;
  shortLabel: string;
  subject: string;
  totalMarks: number;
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
