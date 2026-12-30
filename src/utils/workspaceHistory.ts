import {
  GUIDE_SUBJECTS,
  getSubjectGuideBySlug,
  type GuideSubjectSlug,
} from '../data/guideData';

export type WorkspaceTab = 'exams' | 'history' | 'guide' | 'leaderboard';

export interface WorkspaceRoute {
  tab: WorkspaceTab;
  guideSubject: GuideSubjectSlug | null;
}

export interface WorkspaceHistoryState extends WorkspaceRoute {
  __caWorkspace: true;
  depth: 0 | 1 | 2;
  /** True when a depth-1 guide subject entry was pushed directly from a depth-0 guide overview entry. */
  fromGuideOverview?: true;
}

export interface WorkspaceNavigationPlan {
  nextState: WorkspaceHistoryState;
  method: 'noop' | 'push' | 'replace' | 'go';
  delta?: number;
}

export interface BuildUrlOptions {
  basePath?: string;
  hash?: string;
}

const CANONICAL_EXAM_SUBJECTS: ReadonlyMap<string, string> = new Map(
  GUIDE_SUBJECTS.map((guide) => [
    guide.examFilterSubject.toLowerCase(),
    guide.examFilterSubject,
  ]),
);

function normalizeBasePath(basePath?: string): string {
  const raw = (basePath ?? import.meta.env.BASE_URL ?? '/').trim();
  if (!raw || raw === '/') return '/';
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function normalizeHash(hash?: string): string {
  if (!hash) return '';
  const trimmed = hash.trim();
  if (!trimmed || trimmed === '#') return '';
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
}

function normalizeRoute(route: WorkspaceRoute): WorkspaceRoute {
  if (route.tab !== 'guide') {
    return { tab: route.tab, guideSubject: null };
  }
  const validSubject = route.guideSubject
    ? getSubjectGuideBySlug(route.guideSubject)?.slug ?? null
    : null;
  return { tab: 'guide', guideSubject: validSubject };
}

export function parseRouteFromLocation(search?: string): WorkspaceRoute {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(rawSearch);
  const rawTab = params.get('tab');

  if (rawTab === 'history' || rawTab === 'leaderboard') {
    return { tab: rawTab, guideSubject: null };
  }

  if (rawTab === 'guide') {
    const rawSubject = params.get('subject');
    const matchedSubject = getSubjectGuideBySlug(rawSubject)?.slug ?? null;
    return { tab: 'guide', guideSubject: matchedSubject };
  }

  return { tab: 'exams', guideSubject: null };
}

/**
 * Reads `/?subject=<Subject>` query parameter on boot (e.g. from static subject
 * guide SEO page CTAs) so the Exams Library opens pre-filtered to that subject.
 * Returns null when `tab` is not Exams or when no subject parameter is present.
 */
export function parseSubjectFilterFromLocation(search?: string): string | null {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(rawSearch);
  const rawTab = params.get('tab');
  if (rawTab && rawTab !== 'exams') {
    return null;
  }

  const rawSubject = params.get('subject')?.trim();
  if (!rawSubject) return null;

  const exactCanonical = CANONICAL_EXAM_SUBJECTS.get(rawSubject.toLowerCase());
  if (exactCanonical) {
    return exactCanonical;
  }

  const fromSlug = getSubjectGuideBySlug(rawSubject.toLowerCase());
  if (fromSlug) {
    return fromSlug.examFilterSubject;
  }

  return rawSubject;
}

export function buildUrlForRoute(
  route: WorkspaceRoute,
  options?: BuildUrlOptions,
): string {
  const normalized = normalizeRoute(route);
  const base = normalizeBasePath(options?.basePath);
  const hash = normalizeHash(options?.hash);

  if (normalized.tab === 'history') {
    return `${base}?tab=history${hash}`;
  }
  if (normalized.tab === 'leaderboard') {
    return `${base}?tab=leaderboard${hash}`;
  }
  if (normalized.tab === 'guide') {
    return normalized.guideSubject
      ? `${base}?tab=guide&subject=${encodeURIComponent(normalized.guideSubject)}${hash}`
      : `${base}?tab=guide${hash}`;
  }
  return `${base}${hash}`;
}

export function initWorkspaceHistory(
  initial: WorkspaceRoute,
): WorkspaceHistoryState {
  const normalized = normalizeRoute(initial);
  return {
    tab: normalized.tab,
    guideSubject: normalized.guideSubject,
    __caWorkspace: true,
    depth: 0,
  };
}

export function navigateWorkspaceHistory(
  current: WorkspaceHistoryState,
  target: WorkspaceRoute,
): WorkspaceNavigationPlan {
  const normalizedTarget = normalizeRoute(target);

  if (
    current.tab === normalizedTarget.tab &&
    current.guideSubject === normalizedTarget.guideSubject
  ) {
    return { nextState: current, method: 'noop' };
  }

  // Returning to Exams always pops back to the base entry instead of pushing '/'.
  if (normalizedTarget.tab === 'exams') {
    const nextState: WorkspaceHistoryState = {
      tab: 'exams',
      guideSubject: null,
      __caWorkspace: true,
      depth: 0,
    };
    if (current.depth > 0) {
      return {
        nextState,
        method: 'go',
        delta: -current.depth,
      };
    }
    return {
      nextState,
      method: 'replace',
    };
  }

  // Guide overview target
  if (normalizedTarget.tab === 'guide' && normalizedTarget.guideSubject === null) {
    if (
      current.tab === 'guide' &&
      current.guideSubject !== null &&
      current.depth === 2
    ) {
      return {
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 1,
        },
        method: 'go',
        delta: -1,
      };
    }

    if (
      current.tab === 'guide' &&
      current.guideSubject !== null &&
      current.depth === 1 &&
      current.fromGuideOverview
    ) {
      return {
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
        method: 'go',
        delta: -1,
      };
    }

    if (current.tab === 'exams' && current.depth === 0) {
      return {
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 1,
        },
        method: 'push',
      };
    }

    return {
      nextState: {
        tab: 'guide',
        guideSubject: null,
        __caWorkspace: true,
        depth: current.depth,
      },
      method: 'replace',
    };
  }

  // Specific Guide subject target
  if (normalizedTarget.tab === 'guide' && normalizedTarget.guideSubject !== null) {
    if (current.tab === 'guide' && current.guideSubject === null) {
      if (current.depth < 2) {
        const nextDepth = (current.depth + 1) as 1 | 2;
        return {
          nextState: {
            tab: 'guide',
            guideSubject: normalizedTarget.guideSubject,
            __caWorkspace: true,
            depth: nextDepth,
            ...(current.depth === 0 ? { fromGuideOverview: true as const } : {}),
          },
          method: 'push',
        };
      }
      return {
        nextState: {
          tab: 'guide',
          guideSubject: normalizedTarget.guideSubject,
          __caWorkspace: true,
          depth: 2,
        },
        method: 'replace',
      };
    }

    if (current.tab === 'guide' && current.guideSubject !== null) {
      return {
        nextState: {
          tab: 'guide',
          guideSubject: normalizedTarget.guideSubject,
          __caWorkspace: true,
          depth: current.depth,
          ...(current.depth === 1 && current.fromGuideOverview
            ? { fromGuideOverview: true as const }
            : {}),
        },
        method: 'replace',
      };
    }

    if (current.tab === 'exams' && current.depth === 0) {
      return {
        nextState: {
          tab: 'guide',
          guideSubject: normalizedTarget.guideSubject,
          __caWorkspace: true,
          depth: 1,
        },
        method: 'push',
      };
    }

    return {
      nextState: {
        tab: 'guide',
        guideSubject: normalizedTarget.guideSubject,
        __caWorkspace: true,
        depth: current.depth,
      },
      method: 'replace',
    };
  }

  // History or Leaderboard target
  if (current.tab === 'exams' && current.depth === 0) {
    return {
      nextState: {
        tab: normalizedTarget.tab,
        guideSubject: null,
        __caWorkspace: true,
        depth: 1,
      },
      method: 'push',
    };
  }

  return {
    nextState: {
      tab: normalizedTarget.tab,
      guideSubject: null,
      __caWorkspace: true,
      depth: current.depth,
    },
    method: 'replace',
  };
}

export function readWorkspaceHistoryState(
  rawState: unknown,
  fallbackSearch?: string,
): WorkspaceHistoryState {
  if (rawState !== null && typeof rawState === 'object') {
    const candidate = rawState as Record<string, unknown>;
    const isWorkspace = candidate.__caWorkspace === true;
    const rawDepth = candidate.depth;
    const isValidDepth = rawDepth === 0 || rawDepth === 1 || rawDepth === 2;
    const rawTab = candidate.tab;
    const isValidTab =
      rawTab === 'exams' ||
      rawTab === 'history' ||
      rawTab === 'guide' ||
      rawTab === 'leaderboard';

    if (isWorkspace && isValidDepth && isValidTab) {
      const guideSubject =
        rawTab === 'guide' && typeof candidate.guideSubject === 'string'
          ? getSubjectGuideBySlug(candidate.guideSubject)?.slug ?? null
          : null;
      return {
        tab: rawTab,
        guideSubject,
        __caWorkspace: true,
        depth: rawDepth,
        ...(rawTab === 'guide' &&
        guideSubject !== null &&
        rawDepth === 1 &&
        candidate.fromGuideOverview === true
          ? { fromGuideOverview: true as const }
          : {}),
      };
    }
  }

  return initWorkspaceHistory(parseRouteFromLocation(fallbackSearch));
}
