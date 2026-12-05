import { describe, expect, it } from "vitest";
import {
  buildEnterpriseAnalytics,
  computeDeltaMetric,
  normalizeAnalyticsRange,
} from "../src/admin-review/admin-analytics.helper.js";

describe("Enterprise Analytics Helper (RR Admin Dashboard)", () => {
  it("normalizes date range parameters safely", () => {
    expect(normalizeAnalyticsRange("7D")).toBe("7d");
    expect(normalizeAnalyticsRange("30d")).toBe("30d");
    expect(normalizeAnalyticsRange("90D")).toBe("90d");
    expect(normalizeAnalyticsRange("ALL")).toBe("all");
    expect(normalizeAnalyticsRange("invalid")).toBe("30d");
    expect(normalizeAnalyticsRange(undefined)).toBe("30d");
  });

  it("computes period-over-period percentage deltas with zero-division safety", () => {
    expect(computeDeltaMetric(0, 0)).toEqual({
      current: 0,
      previous: 0,
      deltaPercent: 0,
      trend: "flat",
    });
    expect(computeDeltaMetric(8, 0)).toEqual({
      current: 8,
      previous: 0,
      deltaPercent: 100,
      trend: "up",
    });
    expect(computeDeltaMetric(15, 10)).toEqual({
      current: 15,
      previous: 10,
      deltaPercent: 50,
      trend: "up",
    });
    expect(computeDeltaMetric(6, 12)).toEqual({
      current: 6,
      previous: 12,
      deltaPercent: -50,
      trend: "down",
    });
  });

  it("aggregates user growth, DAU/MAU, engagement, safety resolution rates, and time series", async () => {
    const now = new Date("2026-12-04T06:00:00.000Z");
    const dayMs = 24 * 60 * 60 * 1000;

    const fakePrisma = {
      memberAccount: {
        findMany: async () => [
          {
            id: "acc-1",
            status: "ACTIVE",
            verificationStatus: "VERIFIED",
            createdAt: new Date(now.getTime() - 2 * dayMs),
          },
          {
            id: "acc-2",
            status: "ACTIVE",
            verificationStatus: "VERIFIED",
            createdAt: new Date(now.getTime() - 4 * dayMs),
          },
          {
            id: "acc-3",
            status: "PENDING_VERIFICATION",
            verificationStatus: "UNVERIFIED",
            createdAt: new Date(now.getTime() - 10 * dayMs),
          },
        ],
      },
      authSession: {
        findMany: async () => [
          {
            id: "sess-1",
            accountId: "acc-1",
            createdAt: new Date(now.getTime() - 1 * dayMs),
            lastSeenAt: new Date(now.getTime() - 2 * 3600 * 1000),
            expiresAt: new Date(now.getTime() + 5 * dayMs),
            revokedAt: null,
          },
          {
            id: "sess-2",
            accountId: "acc-2",
            createdAt: new Date(now.getTime() - 5 * dayMs),
            lastSeenAt: new Date(now.getTime() - 5 * dayMs),
            expiresAt: new Date(now.getTime() + 5 * dayMs),
            revokedAt: null,
          },
        ],
      },
      communityPost: {
        findMany: async () => [
          {
            id: "post-1",
            categorySlug: "mental_wellness",
            status: "PUBLISHED",
            createdAt: new Date(now.getTime() - 2 * dayMs),
            deletedAt: null,
          },
          {
            id: "post-2",
            categorySlug: "safety_tips",
            status: "PUBLISHED",
            createdAt: new Date(now.getTime() - 9 * dayMs),
            deletedAt: null,
          },
        ],
      },
      communityGroup: {
        count: async () => 4,
      },
      communityPostLike: {
        findMany: async () => [{ createdAt: new Date(now.getTime() - 1 * dayMs) }],
      },
      communityPostReaction: {
        findMany: async () => [{ createdAt: new Date(now.getTime() - 2 * dayMs) }],
      },
      communityPostComment: {
        findMany: async () => [
          { createdAt: new Date(now.getTime() - 2 * dayMs), deletedAt: null },
        ],
      },
      communityPostSave: {
        findMany: async () => [],
      },
      memberNotification: {
        findMany: async () => [
          {
            isRead: true,
            deliveryStatus: "DELIVERED",
            createdAt: new Date(now.getTime() - 1 * dayMs),
          },
          {
            isRead: false,
            deliveryStatus: "DELIVERED",
            createdAt: new Date(now.getTime() - 2 * dayMs),
          },
        ],
      },
      safetySosEvent: {
        findMany: async () => [
          {
            status: "RESOLVED",
            isTestMode: false,
            createdAt: new Date(now.getTime() - 3 * dayMs),
            resolvedAt: new Date(now.getTime() - 3 * dayMs + 12 * 60 * 1000),
          },
        ],
      },
      memberUserReport: {
        findMany: async () => [
          {
            status: "SUBMITTED",
            category: "HARASSMENT",
            createdAt: new Date(now.getTime() - 1 * dayMs),
            reviewedAt: null,
          },
        ],
      },
      discreetComplaint: {
        findMany: async () => [],
      },
      eligibilitySubmission: {
        findMany: async () => [
          {
            status: "APPROVED",
            submittedAt: new Date(now.getTime() - 2 * dayMs),
            reviewedAt: new Date(now.getTime() - 2 * dayMs + 28 * 60 * 1000),
          },
        ],
      },
      auditEvent: {
        findMany: async () => [
          {
            id: "aud-1",
            actorType: "ADMIN",
            action: "visual_config.published",
            targetType: "PLATFORM_CONFIG",
            targetId: "visual_studio_config_v2",
            outcome: "SUCCESS",
            requestId: "req-1",
            createdAt: new Date(now.getTime() - 3600 * 1000),
          },
        ],
      },
    } as any;

    const result7d = await buildEnterpriseAnalytics(fakePrisma, {
      range: "7d",
      now,
      includeAuditDetails: true,
    });

    expect(result7d.range).toBe("7d");
    expect(result7d.userGrowth.totalUsers).toBe(3);
    expect(result7d.userGrowth.verifiedUsers).toBe(2);
    expect(result7d.userGrowth.pendingUsers).toBe(1);
    expect(result7d.userGrowth.newSignups.current).toBe(2);
    expect(result7d.userGrowth.newSignups.previous).toBe(1);
    expect(result7d.userGrowth.newSignups.deltaPercent).toBe(100);
    expect(result7d.userGrowth.dau).toBe(1);
    expect(result7d.userGrowth.mau).toBe(2);
    expect(result7d.userGrowth.dauMauRatioPercent).toBe(50);

    expect(result7d.platformActivity.communityPosts.current).toBe(1);
    expect(result7d.platformActivity.postEngagement.current).toBe(3);
    expect(result7d.platformActivity.notifications.deliveryRatePercent).toBe(100);
    expect(result7d.platformActivity.notifications.readRatePercent).toBe(50);

    // 2 resolved (1 SOS @ 12m + 1 eligibility @ 28m) out of 3 cases (SOS + open report + eligibility) = 66.7%, avg 20m
    expect(result7d.safetyOperations.resolutionRatePercent.current).toBe(66.7);
    expect(result7d.safetyOperations.avgResponseMinutes.current).toBe(20);
    expect(result7d.timeSeries).toHaveLength(7);
    expect(result7d.recentAuditEvents).toHaveLength(1);
  });
});
