import type { PrismaService } from "../database/prisma.service.js";

export type AnalyticsRangeKey = "7d" | "30d" | "90d" | "all";

export interface AnalyticsDeltaMetric {
  current: number;
  previous: number;
  deltaPercent: number | null;
  trend: "up" | "down" | "flat";
}

export interface AnalyticsTimeSeriesPoint {
  label: string;
  startIso: string;
  endIso: string;
  newSignups: number;
  activeSessions: number;
  communityPosts: number;
  engagements: number;
  safetyAlerts: number;
  verifiedApprovals: number;
}

export interface AnalyticsBreakdownItem {
  key: string;
  label: string;
  count: number;
  sharePercent: number;
}

export interface EnterpriseAnalyticsResponse {
  range: AnalyticsRangeKey;
  rangeLabel: string;
  comparisonLabel: string;
  generatedAt: string;
  windowStartIso: string;
  windowEndIso: string;
  userGrowth: {
    totalUsers: number;
    activeAccounts: number;
    newSignups: AnalyticsDeltaMetric;
    dau: number;
    mau: number;
    dauMauRatioPercent: number;
    verifiedUsers: number;
    pendingUsers: number;
    rejectedUsers: number;
    restrictedOrSuspendedUsers: number;
    verificationBreakdown: AnalyticsBreakdownItem[];
  };
  platformActivity: {
    totalPostsAllTime: number;
    totalCirclesAllTime: number;
    communityPosts: AnalyticsDeltaMetric;
    postEngagement: AnalyticsDeltaMetric;
    activeSessions: AnalyticsDeltaMetric;
    notifications: {
      totalInWindow: number;
      deliveredCount: number;
      readCount: number;
      unreadCount: number;
      deliveryRatePercent: number;
      readRatePercent: number;
    };
    contentByCategory: AnalyticsBreakdownItem[];
  };
  safetyOperations: {
    sosIncidents: AnalyticsDeltaMetric;
    liveSosCount: number;
    testSosCount: number;
    openSafetyReports: number;
    totalSafetyReportsInWindow: number;
    discreetComplaintsInWindow: number;
    openDiscreetComplaints: number;
    pendingEligibilityReviews: number;
    resolutionRatePercent: AnalyticsDeltaMetric;
    avgResponseMinutes: AnalyticsDeltaMetric;
    safetyBreakdown: AnalyticsBreakdownItem[];
  };
  timeSeries: AnalyticsTimeSeriesPoint[];
  recentAuditEvents: Array<{
    id: string;
    actorType: string;
    action: string;
    targetType: string | null;
    targetId: string | null;
    outcome: string;
    requestId: string;
    createdAt: string;
  }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeAnalyticsRange(raw?: string): AnalyticsRangeKey {
  const cleaned = (raw ?? "30d").trim().toLowerCase();
  if (cleaned === "7d" || cleaned === "30d" || cleaned === "90d" || cleaned === "all") {
    return cleaned;
  }
  return "30d";
}

export function computeDeltaMetric(current: number, previous: number): AnalyticsDeltaMetric {
  const safeCurrent = Number.isFinite(current) ? Math.round(current * 10) / 10 : 0;
  const safePrevious = Number.isFinite(previous) ? Math.round(previous * 10) / 10 : 0;

  if (safePrevious === 0) {
    if (safeCurrent === 0) {
      return { current: safeCurrent, previous: safePrevious, deltaPercent: 0, trend: "flat" };
    }
    return {
      current: safeCurrent,
      previous: safePrevious,
      deltaPercent: 100,
      trend: safeCurrent > 0 ? "up" : "down",
    };
  }

  const rawDelta = ((safeCurrent - safePrevious) / Math.abs(safePrevious)) * 100;
  const roundedDelta = Math.round(rawDelta * 10) / 10;
  const trend: "up" | "down" | "flat" =
    roundedDelta > 0.2 ? "up" : roundedDelta < -0.2 ? "down" : "flat";

  return {
    current: safeCurrent,
    previous: safePrevious,
    deltaPercent: roundedDelta,
    trend,
  };
}

function roundOneDecimal(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

function formatShortDate(date: Date, includeYear = false): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = months[date.getUTCMonth()] ?? "Jan";
  if (includeYear) {
    return `${day} ${month} '${String(date.getUTCFullYear()).slice(-2)}`;
  }
  return `${day} ${month}`;
}

async function safeList<T>(fn: (() => Promise<T[]>) | undefined): Promise<T[]> {
  if (!fn) return [];
  try {
    const rows = await fn();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function safeCount(fn: (() => Promise<number>) | undefined): Promise<number> {
  if (!fn) return 0;
  try {
    const val = await fn();
    return typeof val === "number" && Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function toShareBreakdown(
  entries: Array<{ key: string; label: string; count: number }>,
): AnalyticsBreakdownItem[] {
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  return entries.map((entry) => ({
    key: entry.key,
    label: entry.label,
    count: entry.count,
    sharePercent: total > 0 ? roundOneDecimal((entry.count / total) * 100) : 0,
  }));
}

function humanizeCategorySlug(raw: string | null | undefined): string {
  const slug = (raw ?? "community").trim() || "community";
  return slug
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function isResolvedReportStatus(statusRaw: string | null | undefined): boolean {
  const s = (statusRaw ?? "").trim().toUpperCase();
  return (
    s === "RESOLVED" ||
    s === "CLOSED" ||
    s === "ACTIONED" ||
    s === "DISMISSED" ||
    s === "REJECTED" ||
    s === "APPROVED"
  );
}

function isResolvedSosStatus(
  statusRaw: string | null | undefined,
  resolvedAt?: Date | string | null,
): boolean {
  if (resolvedAt) return true;
  const s = (statusRaw ?? "").trim().toUpperCase();
  return s === "RESOLVED" || s === "CLOSED" || s === "CANCELLED" || s === "COMPLETED";
}

export async function buildEnterpriseAnalytics(
  prisma: PrismaService,
  options: {
    range?: string;
    now?: Date;
    includeAuditDetails?: boolean;
  } = {},
): Promise<EnterpriseAnalyticsResponse> {
  const range = normalizeAnalyticsRange(options.range);
  const now = options.now ?? new Date();
  const nowMs = now.getTime();

  const durationDays =
    range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : 30;
  const comparisonWindowMs = durationDays * DAY_MS;

  const currentComparisonStartMs = nowMs - comparisonWindowMs;
  const previousComparisonStartMs = currentComparisonStartMs - comparisonWindowMs;

  // Query earliest timestamp only needed for "all", while bounding row fetches safely.
  const anyPrisma = prisma as Record<string, any>;

  const [
    accounts,
    sessions,
    posts,
    totalGroups,
    likes,
    reactions,
    comments,
    saves,
    notifications,
    sosEvents,
    userReports,
    discreetComplaints,
    eligibilitySubmissions,
    auditEvents,
  ] = await Promise.all([
    safeList<{
      id: string;
      status: string;
      verificationStatus: string;
      createdAt: Date;
    }>(() =>
      anyPrisma.memberAccount?.findMany({
        select: {
          id: true,
          status: true,
          verificationStatus: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
    ),
    safeList<{
      id: string;
      accountId: string;
      createdAt: Date;
      lastSeenAt: Date | null;
      expiresAt: Date;
      revokedAt: Date | null;
    }>(() =>
      anyPrisma.authSession?.findMany({
        select: {
          id: true,
          accountId: true,
          createdAt: true,
          lastSeenAt: true,
          expiresAt: true,
          revokedAt: true,
        },
      }),
    ),
    safeList<{
      id: string;
      categorySlug: string;
      status: string;
      createdAt: Date;
      deletedAt: Date | null;
    }>(() =>
      anyPrisma.communityPost?.findMany({
        select: {
          id: true,
          categorySlug: true,
          status: true,
          createdAt: true,
          deletedAt: true,
        },
      }),
    ),
    safeCount(() => anyPrisma.communityGroup?.count()),
    safeList<{ createdAt: Date }>(() =>
      anyPrisma.communityPostLike?.findMany({ select: { createdAt: true } }),
    ),
    safeList<{ createdAt: Date }>(() =>
      anyPrisma.communityPostReaction?.findMany({ select: { createdAt: true } }),
    ),
    safeList<{ createdAt: Date; deletedAt: Date | null }>(() =>
      anyPrisma.communityPostComment?.findMany({
        select: { createdAt: true, deletedAt: true },
      }),
    ),
    safeList<{ createdAt: Date }>(() =>
      anyPrisma.communityPostSave?.findMany({ select: { createdAt: true } }),
    ),
    safeList<{
      isRead: boolean;
      deliveryStatus: string;
      createdAt: Date;
    }>(() =>
      anyPrisma.memberNotification?.findMany({
        select: {
          isRead: true,
          deliveryStatus: true,
          createdAt: true,
        },
      }),
    ),
    safeList<{
      status: string;
      isTestMode: boolean;
      createdAt: Date;
      resolvedAt: Date | null;
    }>(() =>
      anyPrisma.safetySosEvent?.findMany({
        select: {
          status: true,
          isTestMode: true,
          createdAt: true,
          resolvedAt: true,
        },
      }),
    ),
    safeList<{
      status: string;
      category: string;
      createdAt: Date;
      reviewedAt: Date | null;
    }>(() =>
      anyPrisma.memberUserReport?.findMany({
        select: {
          status: true,
          category: true,
          createdAt: true,
          reviewedAt: true,
        },
      }),
    ),
    safeList<{
      status: string;
      categorySlug: string;
      createdAt: Date;
      updatedAt: Date;
    }>(() =>
      anyPrisma.discreetComplaint?.findMany({
        select: {
          status: true,
          categorySlug: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ),
    safeList<{
      status: string;
      submittedAt: Date;
      reviewedAt: Date | null;
    }>(() =>
      anyPrisma.eligibilitySubmission?.findMany({
        select: {
          status: true,
          submittedAt: true,
          reviewedAt: true,
        },
      }),
    ),
    options.includeAuditDetails === false
      ? Promise.resolve([])
      : safeList<{
          id: string;
          actorType: string;
          action: string;
          targetType: string | null;
          targetId: string | null;
          outcome: string;
          requestId: string;
          createdAt: Date;
        }>(() =>
          anyPrisma.auditEvent?.findMany({
            orderBy: { createdAt: "desc" },
            take: 25,
            select: {
              id: true,
              actorType: true,
              action: true,
              targetType: true,
              targetId: true,
              outcome: true,
              requestId: true,
              createdAt: true,
            },
          }),
        ),
  ]);

  const firstAccount = accounts[0];
  const earliestAccountMs = firstAccount
    ? new Date(firstAccount.createdAt).getTime()
    : nowMs - 90 * DAY_MS;

  const windowStartMs =
    range === "all"
      ? Math.min(earliestAccountMs, nowMs - 30 * DAY_MS)
      : currentComparisonStartMs;

  const inRange = (d: Date | string | null | undefined): boolean => {
    if (!d) return false;
    const ms = new Date(d).getTime();
    return range === "all" ? ms <= nowMs : ms >= windowStartMs && ms <= nowMs;
  };

  const inCurrentDeltaPeriod = (d: Date | string | null | undefined): boolean => {
    if (!d) return false;
    const ms = new Date(d).getTime();
    return ms >= currentComparisonStartMs && ms <= nowMs;
  };

  const inPrevDeltaPeriod = (d: Date | string | null | undefined): boolean => {
    if (!d) return false;
    const ms = new Date(d).getTime();
    return ms >= previousComparisonStartMs && ms < currentComparisonStartMs;
  };

  // 1. User Growth & Verification
  const nonDeletedAccounts = accounts.filter((a) => a.status !== "DELETED");
  const totalUsers = nonDeletedAccounts.length;
  const activeAccounts = nonDeletedAccounts.filter((a) => a.status === "ACTIVE").length;
  const verifiedUsers = nonDeletedAccounts.filter(
    (a) => a.verificationStatus === "VERIFIED",
  ).length;
  const pendingUsers = nonDeletedAccounts.filter(
    (a) =>
      a.verificationStatus === "UNVERIFIED" || a.status === "PENDING_VERIFICATION",
  ).length;
  const rejectedUsers = nonDeletedAccounts.filter(
    (a) => a.verificationStatus === "REJECTED",
  ).length;
  const restrictedOrSuspendedUsers = nonDeletedAccounts.filter(
    (a) => a.status === "RESTRICTED" || a.status === "SUSPENDED",
  ).length;

  const signupsInRange = accounts.filter((a) => inRange(a.createdAt)).length;
  const signupsCurrentPeriod = accounts.filter((a) =>
    inCurrentDeltaPeriod(a.createdAt),
  ).length;
  const signupsPrevPeriod = accounts.filter((a) =>
    inPrevDeltaPeriod(a.createdAt),
  ).length;
  const newSignupsMetric =
    range === "all"
      ? {
          ...computeDeltaMetric(signupsCurrentPeriod, signupsPrevPeriod),
          current: signupsInRange,
        }
      : computeDeltaMetric(signupsCurrentPeriod, signupsPrevPeriod);

  // DAU / MAU from active auth sessions
  const dauCutoffMs = nowMs - DAY_MS;
  const mauCutoffMs = nowMs - 30 * DAY_MS;
  const dauSet = new Set<string>();
  const mauSet = new Set<string>();
  let liveActiveSessionCount = 0;

  for (const s of sessions) {
    const expMs = new Date(s.expiresAt).getTime();
    const isRevoked = Boolean(s.revokedAt);
    if (!isRevoked && expMs > nowMs) {
      liveActiveSessionCount += 1;
    }
    const activityMs = new Date(s.lastSeenAt ?? s.createdAt).getTime();
    if (!isRevoked && activityMs >= dauCutoffMs && activityMs <= nowMs) {
      dauSet.add(s.accountId);
    }
    if (!isRevoked && activityMs >= mauCutoffMs && activityMs <= nowMs) {
      mauSet.add(s.accountId);
    }
  }

  const dau = dauSet.size;
  const mau = mauSet.size;
  const dauMauRatioPercent =
    mau > 0 ? roundOneDecimal((dau / mau) * 100) : 0;

  const sessionsCreatedCurrent = sessions.filter((s) =>
    inCurrentDeltaPeriod(s.createdAt),
  ).length;
  const sessionsCreatedPrev = sessions.filter((s) =>
    inPrevDeltaPeriod(s.createdAt),
  ).length;
  const activeSessionsMetric: AnalyticsDeltaMetric = {
    ...computeDeltaMetric(sessionsCreatedCurrent, sessionsCreatedPrev),
    current: liveActiveSessionCount,
  };

  const verificationBreakdown = toShareBreakdown([
    { key: "verified", label: "Verified Members", count: verifiedUsers },
    { key: "pending", label: "Pending Verification", count: pendingUsers },
    { key: "rejected", label: "Rejected", count: rejectedUsers },
    {
      key: "restricted",
      label: "Restricted / Suspended",
      count: restrictedOrSuspendedUsers,
    },
  ]);

  // 2. Platform Activity
  const activePosts = posts.filter((p) => !p.deletedAt && p.status !== "DELETED");
  const postsInRange = activePosts.filter((p) => inRange(p.createdAt));
  const postsCurrent = activePosts.filter((p) => inCurrentDeltaPeriod(p.createdAt)).length;
  const postsPrev = activePosts.filter((p) => inPrevDeltaPeriod(p.createdAt)).length;
  const communityPostsMetric =
    range === "all"
      ? {
          ...computeDeltaMetric(postsCurrent, postsPrev),
          current: postsInRange.length,
        }
      : computeDeltaMetric(postsCurrent, postsPrev);

  const activeComments = comments.filter((c) => !c.deletedAt);
  const engagementTimestamps: Date[] = [
    ...likes.map((x) => new Date(x.createdAt)),
    ...reactions.map((x) => new Date(x.createdAt)),
    ...activeComments.map((x) => new Date(x.createdAt)),
    ...saves.map((x) => new Date(x.createdAt)),
  ];

  const engagementsInRangeCount = engagementTimestamps.filter((d) => inRange(d)).length;
  const engagementsCurrent = engagementTimestamps.filter((d) =>
    inCurrentDeltaPeriod(d),
  ).length;
  const engagementsPrev = engagementTimestamps.filter((d) =>
    inPrevDeltaPeriod(d),
  ).length;
  const postEngagementMetric =
    range === "all"
      ? {
          ...computeDeltaMetric(engagementsCurrent, engagementsPrev),
          current: engagementsInRangeCount,
        }
      : computeDeltaMetric(engagementsCurrent, engagementsPrev);

  const notificationsInRange = notifications.filter((n) => inRange(n.createdAt));
  const deliveredNotifications = notificationsInRange.filter(
    (n) => (n.deliveryStatus ?? "DELIVERED").toUpperCase() === "DELIVERED",
  ).length;
  const readNotifications = notificationsInRange.filter((n) => Boolean(n.isRead)).length;
  const unreadNotifications = Math.max(
    0,
    notificationsInRange.length - readNotifications,
  );
  const deliveryRatePercent =
    notificationsInRange.length > 0
      ? roundOneDecimal((deliveredNotifications / notificationsInRange.length) * 100)
      : 100;
  const readRatePercent =
    notificationsInRange.length > 0
      ? roundOneDecimal((readNotifications / notificationsInRange.length) * 100)
      : 0;

  const categoryMap = new Map<string, number>();
  const sourcePostsForCategory = postsInRange.length > 0 ? postsInRange : activePosts;
  for (const post of sourcePostsForCategory) {
    const slug = (post.categorySlug || "community").toLowerCase();
    categoryMap.set(slug, (categoryMap.get(slug) ?? 0) + 1);
  }
  const sortedCategories = Array.from(categoryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key, count]) => ({
      key,
      label: humanizeCategorySlug(key),
      count,
    }));
  const contentByCategory = toShareBreakdown(sortedCategories);

  // 3. Safety & Operations
  const sosInRange = sosEvents.filter((e) => inRange(e.createdAt));
  const sosCurrent = sosEvents.filter((e) => inCurrentDeltaPeriod(e.createdAt)).length;
  const sosPrev = sosEvents.filter((e) => inPrevDeltaPeriod(e.createdAt)).length;
  const sosMetric =
    range === "all"
      ? { ...computeDeltaMetric(sosCurrent, sosPrev), current: sosInRange.length }
      : computeDeltaMetric(sosCurrent, sosPrev);

  const liveSosCount = sosInRange.filter((e) => !e.isTestMode).length;
  const testSosCount = sosInRange.filter((e) => Boolean(e.isTestMode)).length;

  const reportsInRange = userReports.filter((r) => inRange(r.createdAt));
  const openSafetyReports = userReports.filter(
    (r) => !isResolvedReportStatus(r.status),
  ).length;

  const complaintsInRange = discreetComplaints.filter((c) => inRange(c.createdAt));
  const openDiscreetComplaints = discreetComplaints.filter(
    (c) => !isResolvedReportStatus(c.status),
  ).length;

  const pendingEligibilityReviews = eligibilitySubmissions.filter(
    (s) => s.status === "PENDING_MANUAL_REVIEW",
  ).length;

  // Resolution rate & Avg response time (current vs previous comparison window)
  const calcResolutionAndResponse = (
    filterFn: (d: Date | string | null | undefined) => boolean,
  ): { resolutionRate: number; avgMinutes: number; sampleCount: number } => {
    const scopedSos = sosEvents.filter((e) => filterFn(e.createdAt));
    const scopedReports = userReports.filter((r) => filterFn(r.createdAt));
    const scopedComplaints = discreetComplaints.filter((c) => filterFn(c.createdAt));
    const scopedEligibility = eligibilitySubmissions.filter((s) =>
      filterFn(s.submittedAt),
    );

    const totalCases =
      scopedSos.length +
      scopedReports.length +
      scopedComplaints.length +
      scopedEligibility.length;

    let resolvedCases = 0;
    const responseDurationsMinutes: number[] = [];

    for (const e of scopedSos) {
      if (isResolvedSosStatus(e.status, e.resolvedAt)) {
        resolvedCases += 1;
        if (e.resolvedAt) {
          const diffMin =
            (new Date(e.resolvedAt).getTime() - new Date(e.createdAt).getTime()) /
            60000;
          if (diffMin >= 0) responseDurationsMinutes.push(diffMin);
        }
      }
    }
    for (const r of scopedReports) {
      if (isResolvedReportStatus(r.status)) {
        resolvedCases += 1;
        if (r.reviewedAt) {
          const diffMin =
            (new Date(r.reviewedAt).getTime() - new Date(r.createdAt).getTime()) /
            60000;
          if (diffMin >= 0) responseDurationsMinutes.push(diffMin);
        }
      }
    }
    for (const c of scopedComplaints) {
      if (isResolvedReportStatus(c.status)) {
        resolvedCases += 1;
        const diffMin =
          (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()) /
          60000;
        if (diffMin >= 0) responseDurationsMinutes.push(diffMin);
      }
    }
    for (const s of scopedEligibility) {
      if (s.status === "APPROVED" || s.status === "REJECTED") {
        resolvedCases += 1;
        if (s.reviewedAt) {
          const diffMin =
            (new Date(s.reviewedAt).getTime() - new Date(s.submittedAt).getTime()) /
            60000;
          if (diffMin >= 0) responseDurationsMinutes.push(diffMin);
        }
      }
    }

    const resolutionRate =
      totalCases > 0 ? roundOneDecimal((resolvedCases / totalCases) * 100) : 100;
    const avgMinutes =
      responseDurationsMinutes.length > 0
        ? roundOneDecimal(
            responseDurationsMinutes.reduce((a, b) => a + b, 0) /
              responseDurationsMinutes.length,
          )
        : 0;

    return {
      resolutionRate,
      avgMinutes,
      sampleCount: totalCases,
    };
  };

  const rangeOpsStats = calcResolutionAndResponse(inRange);
  const currentOpsStats = calcResolutionAndResponse(inCurrentDeltaPeriod);
  const prevOpsStats = calcResolutionAndResponse(inPrevDeltaPeriod);

  const resolutionRateMetric: AnalyticsDeltaMetric = {
    ...computeDeltaMetric(currentOpsStats.resolutionRate, prevOpsStats.resolutionRate),
    current: rangeOpsStats.resolutionRate,
  };
  const avgResponseMetric: AnalyticsDeltaMetric = {
    ...computeDeltaMetric(currentOpsStats.avgMinutes, prevOpsStats.avgMinutes),
    current: rangeOpsStats.avgMinutes,
  };

  const safetyBreakdown = toShareBreakdown([
    { key: "sos_live", label: "Live SOS Alerts", count: liveSosCount },
    { key: "sos_test", label: "Test-Mode SOS Drills", count: testSosCount },
    {
      key: "safety_reports",
      label: "Member Safety Reports",
      count: reportsInRange.length,
    },
    {
      key: "discreet_complaints",
      label: "Discreet Complaints",
      count: complaintsInRange.length,
    },
  ]);

  // 4. Multi-series Time-Series Buckets
  const bucketCount =
    range === "7d" ? 7 : range === "30d" ? 15 : range === "90d" ? 15 : 12;
  const seriesStartMs = windowStartMs;
  const totalSpanMs = Math.max(DAY_MS, nowMs - seriesStartMs);
  const stepMs = totalSpanMs / bucketCount;
  const includeYearInLabels = totalSpanMs > 180 * DAY_MS;

  const timeSeries: AnalyticsTimeSeriesPoint[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const bStart = Math.round(seriesStartMs + i * stepMs);
    const bEnd = i === bucketCount - 1 ? nowMs + 1 : Math.round(seriesStartMs + (i + 1) * stepMs);
    const labelDate = new Date(i === bucketCount - 1 ? nowMs : bStart);

    const inBucket = (d: Date | string | null | undefined): boolean => {
      if (!d) return false;
      const ms = new Date(d).getTime();
      return ms >= bStart && ms < bEnd;
    };

    timeSeries.push({
      label: formatShortDate(labelDate, includeYearInLabels),
      startIso: new Date(bStart).toISOString(),
      endIso: new Date(Math.min(bEnd, nowMs)).toISOString(),
      newSignups: accounts.filter((a) => inBucket(a.createdAt)).length,
      activeSessions: sessions.filter((s) => inBucket(s.lastSeenAt ?? s.createdAt))
        .length,
      communityPosts: activePosts.filter((p) => inBucket(p.createdAt)).length,
      engagements: engagementTimestamps.filter((d) => inBucket(d)).length,
      safetyAlerts:
        sosEvents.filter((e) => inBucket(e.createdAt)).length +
        userReports.filter((r) => inBucket(r.createdAt)).length +
        discreetComplaints.filter((c) => inBucket(c.createdAt)).length,
      verifiedApprovals: eligibilitySubmissions.filter(
        (s) => s.status === "APPROVED" && inBucket(s.reviewedAt ?? s.submittedAt),
      ).length,
    });
  }

  const rangeLabel =
    range === "7d"
      ? "Last 7 Days"
      : range === "30d"
        ? "Last 30 Days"
        : range === "90d"
          ? "Last 90 Days"
          : "All Time";
  const comparisonLabel =
    range === "7d"
      ? "vs prior 7 days"
      : range === "90d"
        ? "vs prior 90 days"
        : "vs prior 30 days";

  return {
    range,
    rangeLabel,
    comparisonLabel,
    generatedAt: now.toISOString(),
    windowStartIso: new Date(windowStartMs).toISOString(),
    windowEndIso: now.toISOString(),
    userGrowth: {
      totalUsers,
      activeAccounts,
      newSignups: newSignupsMetric,
      dau,
      mau,
      dauMauRatioPercent,
      verifiedUsers,
      pendingUsers,
      rejectedUsers,
      restrictedOrSuspendedUsers,
      verificationBreakdown,
    },
    platformActivity: {
      totalPostsAllTime: activePosts.length,
      totalCirclesAllTime: totalGroups,
      communityPosts: communityPostsMetric,
      postEngagement: postEngagementMetric,
      activeSessions: activeSessionsMetric,
      notifications: {
        totalInWindow: notificationsInRange.length,
        deliveredCount: deliveredNotifications,
        readCount: readNotifications,
        unreadCount: unreadNotifications,
        deliveryRatePercent,
        readRatePercent,
      },
      contentByCategory,
    },
    safetyOperations: {
      sosIncidents: sosMetric,
      liveSosCount,
      testSosCount,
      openSafetyReports,
      totalSafetyReportsInWindow: reportsInRange.length,
      discreetComplaintsInWindow: complaintsInRange.length,
      openDiscreetComplaints,
      pendingEligibilityReviews,
      resolutionRatePercent: resolutionRateMetric,
      avgResponseMinutes: avgResponseMetric,
      safetyBreakdown,
    },
    timeSeries,
    recentAuditEvents: auditEvents.map((ev) => ({
      id: ev.id,
      actorType: ev.actorType,
      action: ev.action,
      targetType: ev.targetType ?? null,
      targetId: ev.targetId ?? null,
      outcome: ev.outcome,
      requestId: ev.requestId,
      createdAt: new Date(ev.createdAt).toISOString(),
    })),
  };
}
