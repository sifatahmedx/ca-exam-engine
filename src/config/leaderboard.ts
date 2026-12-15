/**
 * Shared Course Leaderboard configuration (Google Apps Script JSON endpoint).
 *
 * The backing Google Sheet remains strictly private (Restricted — Owner only)
 * so end users never see or access the spreadsheet itself; they only read and
 * write sanitized course ranking JSON through this public Web App endpoint.
 *
 * Automated tests (`MODE === 'test'`) default to offline mode unless
 * `VITE_LEADERBOARD_API_URL` is explicitly provided.
 */
export const DEFAULT_LEADERBOARD_API_URL =
  'https://script.google.com/macros/s/AKfycbzq9v3ev2GEquO4Ljw8ndUGe8MR4Z4gyNYLpQUB9ypH8s_mh2xdNiIG-40JGNBP3jRi/exec';

export const LEADERBOARD_API_URL = (
  import.meta.env.VITE_LEADERBOARD_API_URL ??
  (import.meta.env.MODE === 'test' ? '' : DEFAULT_LEADERBOARD_API_URL)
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
    shortLabel: 'Mgmt Info',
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
