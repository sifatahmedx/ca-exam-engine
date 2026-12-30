import { describe, expect, it } from 'vitest';
import {
  buildUrlForRoute,
  initWorkspaceHistory,
  navigateWorkspaceHistory,
  parseRouteFromLocation,
  parseSubjectFilterFromLocation,
  readWorkspaceHistoryState,
} from './workspaceHistory';

describe('workspaceHistory', () => {
  describe('parseRouteFromLocation', () => {
    it('defaults empty or unknown query params to exams', () => {
      expect(parseRouteFromLocation('')).toEqual({
        tab: 'exams',
        guideSubject: null,
      });
      expect(parseRouteFromLocation('?tab=unknown')).toEqual({
        tab: 'exams',
        guideSubject: null,
      });
    });

    it('parses history and leaderboard and ignores subject when not on guide', () => {
      expect(parseRouteFromLocation('?tab=history&subject=accounting')).toEqual({
        tab: 'history',
        guideSubject: null,
      });
      expect(parseRouteFromLocation('?tab=leaderboard&subject=assurance')).toEqual({
        tab: 'leaderboard',
        guideSubject: null,
      });
    });

    it('parses guide overview and valid subject slugs', () => {
      expect(parseRouteFromLocation('?tab=guide')).toEqual({
        tab: 'guide',
        guideSubject: null,
      });
      expect(parseRouteFromLocation('?tab=guide&subject=accounting')).toEqual({
        tab: 'guide',
        guideSubject: 'accounting',
      });
      expect(
        parseRouteFromLocation('?tab=guide&subject=business-technology-finance'),
      ).toEqual({
        tab: 'guide',
        guideSubject: 'business-technology-finance',
      });
    });

    it('drops invalid guide subject slugs back to guide overview', () => {
      expect(parseRouteFromLocation('?tab=guide&subject=nonexistent')).toEqual({
        tab: 'guide',
        guideSubject: null,
      });
    });
  });

  describe('buildUrlForRoute', () => {
    it('builds canonical workspace URLs', () => {
      expect(buildUrlForRoute({ tab: 'exams', guideSubject: null })).toBe('/');
      expect(
        buildUrlForRoute({ tab: 'exams', guideSubject: 'accounting' }),
      ).toBe('/');
      expect(buildUrlForRoute({ tab: 'history', guideSubject: null })).toBe(
        '/?tab=history',
      );
      expect(buildUrlForRoute({ tab: 'leaderboard', guideSubject: null })).toBe(
        '/?tab=leaderboard',
      );
      expect(buildUrlForRoute({ tab: 'guide', guideSubject: null })).toBe(
        '/?tab=guide',
      );
      expect(
        buildUrlForRoute({ tab: 'guide', guideSubject: 'business-law' }),
      ).toBe('/?tab=guide&subject=business-law');
    });

    it('respects custom basePath (BASE_URL) and preserves URL hash', () => {
      expect(
        buildUrlForRoute(
          { tab: 'exams', guideSubject: null },
          { basePath: '/ca-exam-engine/', hash: '#top' },
        ),
      ).toBe('/ca-exam-engine/#top');
      expect(
        buildUrlForRoute(
          { tab: 'guide', guideSubject: 'accounting' },
          { basePath: '/ca-exam-engine', hash: '#guide-faq' },
        ),
      ).toBe('/ca-exam-engine/?tab=guide&subject=accounting#guide-faq');
    });
  });

  describe('parseSubjectFilterFromLocation', () => {
    it('reads /?subject=<Subject> for homepage pre-filtering and ignores non-exams tabs', () => {
      expect(parseSubjectFilterFromLocation('?subject=Accounting')).toBe('Accounting');
      expect(
        parseSubjectFilterFromLocation(
          '?subject=Business%2C%20Technology%20%26%20Finance',
        ),
      ).toBe('Business, Technology & Finance');
      expect(parseSubjectFilterFromLocation('?subject=business-law')).toBe('Law');
      expect(parseSubjectFilterFromLocation('?tab=guide&subject=accounting')).toBeNull();
      expect(parseSubjectFilterFromLocation('?tab=history&subject=Law')).toBeNull();
      expect(parseSubjectFilterFromLocation('')).toBeNull();
    });
  });

  describe('initWorkspaceHistory', () => {
    it('marks initial state at depth 0', () => {
      expect(initWorkspaceHistory({ tab: 'exams', guideSubject: null })).toEqual({
        tab: 'exams',
        guideSubject: null,
        __caWorkspace: true,
        depth: 0,
      });
      expect(
        initWorkspaceHistory({ tab: 'guide', guideSubject: 'accounting' }),
      ).toEqual({
        tab: 'guide',
        guideSubject: 'accounting',
        __caWorkspace: true,
        depth: 0,
      });
    });
  });

  describe('navigateWorkspaceHistory', () => {
    it('returns noop when navigating to the exact current route', () => {
      const current = initWorkspaceHistory({
        tab: 'guide',
        guideSubject: 'accounting',
      });
      const plan = navigateWorkspaceHistory(current, {
        tab: 'guide',
        guideSubject: 'accounting',
      });
      expect(plan).toEqual({ nextState: current, method: 'noop' });
    });

    it('pushes Guide from Exams(0) and pops back with go(-1)', () => {
      const exams0 = initWorkspaceHistory({ tab: 'exams', guideSubject: null });
      const toGuide = navigateWorkspaceHistory(exams0, {
        tab: 'guide',
        guideSubject: null,
      });
      expect(toGuide).toEqual({
        method: 'push',
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 1,
        },
      });

      const backToExams = navigateWorkspaceHistory(toGuide.nextState, {
        tab: 'exams',
        guideSubject: null,
      });
      expect(backToExams).toEqual({
        method: 'go',
        delta: -1,
        nextState: {
          tab: 'exams',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });
    });

    it('tracks Exams(0) -> Guide(1) -> Subject(2) -> reverse to Guide(1) and go(-2) to Exams(0)', () => {
      const exams0 = initWorkspaceHistory({ tab: 'exams', guideSubject: null });
      const guide1 = navigateWorkspaceHistory(exams0, {
        tab: 'guide',
        guideSubject: null,
      }).nextState;

      const accounting2Plan = navigateWorkspaceHistory(guide1, {
        tab: 'guide',
        guideSubject: 'accounting',
      });
      expect(accounting2Plan).toEqual({
        method: 'push',
        nextState: {
          tab: 'guide',
          guideSubject: 'accounting',
          __caWorkspace: true,
          depth: 2,
        },
      });

      // Switching between subjects replaces at depth 2
      const assurance2Plan = navigateWorkspaceHistory(accounting2Plan.nextState, {
        tab: 'guide',
        guideSubject: 'assurance',
      });
      expect(assurance2Plan).toEqual({
        method: 'replace',
        nextState: {
          tab: 'guide',
          guideSubject: 'assurance',
          __caWorkspace: true,
          depth: 2,
        },
      });

      // Back to Guide overview from Subject(2) uses go(-1)
      const backToGuide = navigateWorkspaceHistory(assurance2Plan.nextState, {
        tab: 'guide',
        guideSubject: null,
      });
      expect(backToGuide).toEqual({
        method: 'go',
        delta: -1,
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 1,
        },
      });

      // Direct jump from Subject(2) to Exams uses go(-2)
      const backToExams = navigateWorkspaceHistory(assurance2Plan.nextState, {
        tab: 'exams',
        guideSubject: null,
      });
      expect(backToExams).toEqual({
        method: 'go',
        delta: -2,
        nextState: {
          tab: 'exams',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });
    });

    it('preserves depth invariant when switching from Subject(2) to History/Leaderboard', () => {
      const subject2 = {
        tab: 'guide' as const,
        guideSubject: 'accounting' as const,
        __caWorkspace: true as const,
        depth: 2 as const,
      };

      const toHistory = navigateWorkspaceHistory(subject2, {
        tab: 'history',
        guideSubject: null,
      });
      expect(toHistory).toEqual({
        method: 'replace',
        nextState: {
          tab: 'history',
          guideSubject: null,
          __caWorkspace: true,
          depth: 2,
        },
      });

      const toLeaderboard = navigateWorkspaceHistory(toHistory.nextState, {
        tab: 'leaderboard',
        guideSubject: null,
      });
      expect(toLeaderboard).toEqual({
        method: 'replace',
        nextState: {
          tab: 'leaderboard',
          guideSubject: null,
          __caWorkspace: true,
          depth: 2,
        },
      });

      const toExams = navigateWorkspaceHistory(toLeaderboard.nextState, {
        tab: 'exams',
        guideSubject: null,
      });
      expect(toExams).toEqual({
        method: 'go',
        delta: -2,
        nextState: {
          tab: 'exams',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });

      // Going back into Guide -> Subject from depth 2 stays capped at depth 2 via replace
      const backToGuideAt2 = navigateWorkspaceHistory(toHistory.nextState, {
        tab: 'guide',
        guideSubject: null,
      });
      expect(backToGuideAt2).toEqual({
        method: 'replace',
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 2,
        },
      });
      const backToSubjectAt2 = navigateWorkspaceHistory(backToGuideAt2.nextState, {
        tab: 'guide',
        guideSubject: 'business-law',
      });
      expect(backToSubjectAt2).toEqual({
        method: 'replace',
        nextState: {
          tab: 'guide',
          guideSubject: 'business-law',
          __caWorkspace: true,
          depth: 2,
        },
      });
    });

    it('handles direct landing on /?tab=guide(0)', () => {
      const guide0 = initWorkspaceHistory({ tab: 'guide', guideSubject: null });

      const toExams = navigateWorkspaceHistory(guide0, {
        tab: 'exams',
        guideSubject: null,
      });
      expect(toExams).toEqual({
        method: 'replace',
        nextState: {
          tab: 'exams',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });

      const toHistory = navigateWorkspaceHistory(guide0, {
        tab: 'history',
        guideSubject: null,
      });
      expect(toHistory).toEqual({
        method: 'replace',
        nextState: {
          tab: 'history',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });

      const toSubject = navigateWorkspaceHistory(guide0, {
        tab: 'guide',
        guideSubject: 'information-technology',
      });
      expect(toSubject).toEqual({
        method: 'push',
        nextState: {
          tab: 'guide',
          guideSubject: 'information-technology',
          __caWorkspace: true,
          depth: 1,
          fromGuideOverview: true,
        },
      });

      // Returning from depth-1 Guide subject (pushed from depth-0 Guide overview) pops via go(-1) instead of duplicating Guide
      const backToGuide0 = navigateWorkspaceHistory(toSubject.nextState, {
        tab: 'guide',
        guideSubject: null,
      });
      expect(backToGuide0).toEqual({
        method: 'go',
        delta: -1,
        nextState: {
          tab: 'guide',
          guideSubject: null,
          __caWorkspace: true,
          depth: 0,
        },
      });
    });

    it('handles Exams(0) -> History(1) -> Leaderboard(1) -> Exams(0)', () => {
      const exams0 = initWorkspaceHistory({ tab: 'exams', guideSubject: null });
      const history1 = navigateWorkspaceHistory(exams0, {
        tab: 'history',
        guideSubject: null,
      });
      expect(history1.method).toBe('push');
      expect(history1.nextState.depth).toBe(1);

      const leaderboard1 = navigateWorkspaceHistory(history1.nextState, {
        tab: 'leaderboard',
        guideSubject: null,
      });
      expect(leaderboard1.method).toBe('replace');
      expect(leaderboard1.nextState.depth).toBe(1);

      const backToExams = navigateWorkspaceHistory(leaderboard1.nextState, {
        tab: 'exams',
        guideSubject: null,
      });
      expect(backToExams.method).toBe('go');
      expect(backToExams.delta).toBe(-1);
      expect(backToExams.nextState.depth).toBe(0);
    });
  });

  describe('readWorkspaceHistoryState', () => {
    it('returns validated workspace state as-is', () => {
      const valid = {
        tab: 'guide',
        guideSubject: 'principles-of-taxation',
        __caWorkspace: true,
        depth: 2,
      };
      expect(readWorkspaceHistoryState(valid, '/')).toEqual(valid);
    });

    it('falls back to parsing search when state is missing or malformed', () => {
      expect(readWorkspaceHistoryState(null, '?tab=guide&subject=accounting')).toEqual({
        tab: 'guide',
        guideSubject: 'accounting',
        __caWorkspace: true,
        depth: 0,
      });
      expect(
        readWorkspaceHistoryState(
          { tab: 'history', guideSubject: null, __caWorkspace: false, depth: 1 },
          '?tab=leaderboard',
        ),
      ).toEqual({
        tab: 'leaderboard',
        guideSubject: null,
        __caWorkspace: true,
        depth: 0,
      });
      expect(
        readWorkspaceHistoryState(
          { tab: 'guide', guideSubject: 'accounting', __caWorkspace: true, depth: 3 },
          '?tab=history',
        ),
      ).toEqual({
        tab: 'history',
        guideSubject: null,
        __caWorkspace: true,
        depth: 0,
      });
    });

    it('sanitizes invalid subject slugs inside otherwise valid state', () => {
      expect(
        readWorkspaceHistoryState(
          { tab: 'guide', guideSubject: 'bad-slug', __caWorkspace: true, depth: 1 },
          '/',
        ),
      ).toEqual({
        tab: 'guide',
        guideSubject: null,
        __caWorkspace: true,
        depth: 1,
      });
    });
  });
});
