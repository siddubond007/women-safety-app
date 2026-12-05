import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Clock3,
  Download,
  Minus,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  Siren,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EChartBox } from "../components/charts/EChartBox";
import { RegistrationPolicyPanel } from "../components/RegistrationPolicyPanel";
import { StatusPill } from "../components/StatusPill";
import { StateCard } from "../components/ui/SakhiDesignSystem";
import { adminApi, AdminApiError } from "../services/api/adminApi";
import { adminAuthService } from "../services/auth/adminAuthService";

type AnalyticsRangeKey = "7d" | "30d" | "90d" | "all";

interface AnalyticsDeltaMetric {
  current: number;
  previous: number;
  deltaPercent: number | null;
  trend: "up" | "down" | "flat";
}

interface AnalyticsTimeSeriesPoint {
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

interface AnalyticsBreakdownItem {
  key: string;
  label: string;
  count: number;
  sharePercent: number;
}

interface EnterpriseAnalyticsResponse {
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

type ReviewQueueItem = {
  id: string;
  submissionId: string;
  accountId: string;
  reference: string;
  displayName: string;
  emailMasked: string;
  phoneMasked: string;
  submittedAt: string;
};

const RANGE_OPTIONS: Array<{ key: AnalyticsRangeKey; label: string }> = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "all", label: "All Time" },
];

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

const titleFromAction = (action: string) =>
  action
    .split(".")
    .map((part) => part.replace(/_/g, " "))
    .join(" · ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

function DeltaBadge({
  metric,
  comparisonLabel,
  invertGoodDirection = false,
}: {
  metric: AnalyticsDeltaMetric;
  comparisonLabel: string;
  invertGoodDirection?: boolean;
}) {
  const pct = metric.deltaPercent ?? 0;
  const isPositiveTone = invertGoodDirection
    ? metric.trend === "down"
    : metric.trend === "up";
  const isNegativeTone = invertGoodDirection
    ? metric.trend === "up"
    : metric.trend === "down";

  const cls = isPositiveTone
    ? "metric-delta metric-delta--up"
    : isNegativeTone
      ? "metric-delta metric-delta--down"
      : "metric-delta metric-delta--neutral";

  return (
    <span className={cls} title={`Previous period: ${metric.previous}`}>
      {metric.trend === "up" ? (
        <ArrowUpRight size={13} />
      ) : metric.trend === "down" ? (
        <ArrowDownRight size={13} />
      ) : (
        <Minus size={12} />
      )}
      {pct > 0 ? `+${pct}%` : `${pct}%`} {comparisonLabel}
    </span>
  );
}

function buildSparklineOption(values: number[], color: string): EChartsOption {
  const safeValues = values.length > 0 ? values : [0, 0];
  return {
    animation: false,
    grid: { left: 2, right: 2, top: 4, bottom: 2 },
    xAxis: {
      type: "category",
      show: false,
      data: safeValues.map((_, idx) => idx),
    },
    yAxis: {
      type: "value",
      show: false,
      min: 0,
    },
    series: [
      {
        type: "line",
        data: safeValues,
        smooth: true,
        symbol: "none",
        lineStyle: { width: 2, color },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}42` },
              { offset: 1, color: `${color}04` },
            ],
          },
        },
      },
    ],
  };
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<AnalyticsRangeKey>("30d");
  const [analytics, setAnalytics] = useState<EnterpriseAnalyticsResponse | null>(
    null,
  );
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const profile = adminAuthService.getProfile();
  const canManageAccounts =
    profile.role === "SUPER_ADMIN" || profile.role === "VERIFICATION_ADMIN";

  const loadAnalytics = useCallback(
    async (selectedRange: AnalyticsRangeKey, isBackgroundRefresh = false) => {
      if (isBackgroundRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");
      try {
        const [analyticsData, queueData] = await Promise.all([
          adminApi<EnterpriseAnalyticsResponse>(
            `/admin-review/analytics?range=${encodeURIComponent(selectedRange)}`,
          ),
          canManageAccounts
            ? adminApi<ReviewQueueItem[]>("/admin-review/queue").catch(() => [])
            : Promise.resolve([]),
        ]);
        setAnalytics(analyticsData);
        setQueue(queueData);
      } catch (cause) {
        if (cause instanceof AdminApiError && cause.statusCode === 401) {
          await adminAuthService.signOut().catch(() => {});
          navigate("/login", { replace: true });
          return;
        }
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load live enterprise analytics from PostgreSQL.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canManageAccounts, navigate],
  );

  useEffect(() => {
    const isRefresh = analytics !== null;
    void Promise.resolve().then(() => {
      void loadAnalytics(range, isRefresh);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, loadAnalytics]);

  const handleExportCsv = useCallback(() => {
    if (!analytics) return;
    const headers = [
      "Period",
      "Start ISO",
      "End ISO",
      "New Signups",
      "Active Sessions",
      "Community Posts",
      "Post Engagements",
      "Safety & Moderation Alerts",
      "Verified Approvals",
    ];
    const rows = analytics.timeSeries.map((pt) => [
      `"${pt.label.replace(/"/g, '""')}"`,
      pt.startIso,
      pt.endIso,
      String(pt.newSignups),
      String(pt.activeSessions),
      String(pt.communityPosts),
      String(pt.engagements),
      String(pt.safetyAlerts),
      String(pt.verifiedApprovals),
    ]);
    const summaryFooter = [
      "",
      `"RR Enterprise Analytics Summary (${analytics.rangeLabel})"`,
      `"Total Users",${analytics.userGrowth.totalUsers}`,
      `"Verified Users",${analytics.userGrowth.verifiedUsers}`,
      `"Pending Verification",${analytics.userGrowth.pendingUsers}`,
      `"DAU",${analytics.userGrowth.dau}`,
      `"MAU",${analytics.userGrowth.mau}`,
      `"Resolution Rate (%)",${analytics.safetyOperations.resolutionRatePercent.current}`,
      `"Avg Response Time (min)",${analytics.safetyOperations.avgResponseMinutes.current}`,
    ];
    const csvContent =
      [headers.join(","), ...rows.map((r) => r.join(",")), ...summaryFooter].join(
        "\n",
      );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rr-analytics-${analytics.range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [analytics]);

  const growthTrendOption = useMemo<EChartsOption>(() => {
    const series = analytics?.timeSeries ?? [];
    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(34, 21, 40, 0.94)",
        borderColor: "rgba(255, 255, 255, 0.12)",
        textStyle: { color: "#FCEFF9", fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        icon: "circle",
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: "#6E5E76", fontSize: 12, fontWeight: 600 },
      },
      grid: { left: 12, right: 16, top: 38, bottom: 8, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: series.map((pt) => pt.label),
        axisLine: { lineStyle: { color: "#E7DCE9" } },
        axisLabel: { color: "#85768C", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        splitLine: { lineStyle: { color: "#F2EAF4", type: "dashed" } },
        axisLabel: { color: "#85768C", fontSize: 11 },
      },
      series: [
        {
          name: "New Signups",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: series.map((pt) => pt.newSignups),
          itemStyle: { color: "#B94776" },
          lineStyle: { width: 2.6, color: "#B94776" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(185, 71, 118, 0.26)" },
                { offset: 1, color: "rgba(185, 71, 118, 0.01)" },
              ],
            },
          },
        },
        {
          name: "Active Sessions",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: series.map((pt) => pt.activeSessions),
          itemStyle: { color: "#7B3FA0" },
          lineStyle: { width: 2.4, color: "#7B3FA0" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(123, 63, 160, 0.20)" },
                { offset: 1, color: "rgba(123, 63, 160, 0.01)" },
              ],
            },
          },
        },
        {
          name: "Post Engagements",
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: series.map((pt) => pt.engagements),
          itemStyle: { color: "#2F855A" },
          lineStyle: { width: 2.2, color: "#2F855A" },
        },
        {
          name: "Safety Alerts",
          type: "bar",
          barMaxWidth: 16,
          data: series.map((pt) => pt.safetyAlerts),
          itemStyle: {
            color: "rgba(217, 119, 6, 0.72)",
            borderRadius: [5, 5, 0, 0],
          },
        },
      ],
    };
  }, [analytics]);

  const verificationDonutOption = useMemo<EChartsOption>(() => {
    const items = analytics?.userGrowth.verificationBreakdown ?? [];
    const palette = ["#2F855A", "#D97706", "#C53030", "#7B3FA0"];
    return {
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(34, 21, 40, 0.94)",
        borderColor: "rgba(255, 255, 255, 0.12)",
        textStyle: { color: "#FCEFF9", fontSize: 12 },
        formatter: "{b}: <strong>{c}</strong> ({d}%)",
      },
      legend: {
        bottom: 0,
        left: "center",
        icon: "circle",
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: "#6E5E76", fontSize: 11.5 },
      },
      series: [
        {
          name: "Verification Status",
          type: "pie",
          radius: ["50%", "74%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: "#FFFFFF",
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: "{c}",
            fontSize: 11.5,
            fontWeight: "bold",
            color: "#3E2F47",
          },
          data: items.map((item, index) => ({
            name: item.label,
            value: item.count,
            itemStyle: { color: palette[index % palette.length] },
          })),
        },
      ],
    };
  }, [analytics]);

  const safetyAndContentBarOption = useMemo<EChartsOption>(() => {
    const safetyItems = analytics?.safetyOperations.safetyBreakdown ?? [];
    const contentItems = analytics?.platformActivity.contentByCategory ?? [];
    const combined = [
      ...safetyItems.map((s) => ({
        label: s.label,
        count: s.count,
        color: "#C85585",
      })),
      ...contentItems.slice(0, 4).map((c) => ({
        label: `Feed: ${c.label}`,
        count: c.count,
        color: "#6B46C1",
      })),
    ];

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(34, 21, 40, 0.94)",
        borderColor: "rgba(255, 255, 255, 0.12)",
        textStyle: { color: "#FCEFF9", fontSize: 12 },
      },
      grid: { left: 12, right: 20, top: 12, bottom: 12, containLabel: true },
      xAxis: {
        type: "value",
        minInterval: 1,
        splitLine: { lineStyle: { color: "#F2EAF4", type: "dashed" } },
        axisLabel: { color: "#85768C", fontSize: 11 },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: combined.map((item) => item.label),
        axisLine: { lineStyle: { color: "#E7DCE9" } },
        axisLabel: { color: "#4D3B56", fontSize: 11.5, fontWeight: 600 },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 18,
          data: combined.map((item) => ({
            value: item.count,
            itemStyle: {
              color: item.color,
              borderRadius: [0, 6, 6, 0],
            },
          })),
        },
      ],
    };
  }, [analytics]);

  if (loading && !analytics) {
    return (
      <div className="dashboard-page">
        <StateCard
          variant="loading"
          title="Loading live RR enterprise analytics"
          message="Aggregating PostgreSQL user cohorts, DAU/MAU sessions, engagement velocity, and safety response metrics..."
        />
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="dashboard-page">
        <section className="panel dashboard-state" role="alert">
          <div>
            <AlertCircle size={30} />
            <h2>Live analytics unavailable</h2>
            <p>{error}</p>
            <button
              className="button button--primary"
              type="button"
              onClick={() => void loadAnalytics(range)}
            >
              <RefreshCw size={15} /> Retry live query
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!analytics) return null;

  const series = analytics.timeSeries;

  return (
    <div className="dashboard-page">
      <section className="page-heading analytics-page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> RR GOVERNANCE &amp; REAL-TIME TELEMETRY
          </div>
          <h1>Enterprise Overview &amp; Analytics</h1>
          <p>
            Live read-only aggregations from Supabase PostgreSQL across user growth, active sessions, community engagement, and safety operations ({analytics.rangeLabel}).
          </p>
        </div>

        <div className="analytics-toolbar" role="toolbar" aria-label="Analytics controls">
          <div className="analytics-range-pills" role="group" aria-label="Date range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={
                  "analytics-range-pill" +
                  (range === opt.key ? " analytics-range-pill--active" : "")
                }
                onClick={() => setRange(opt.key)}
                disabled={refreshing}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="button button--secondary"
            onClick={handleExportCsv}
          >
            <Download size={14} /> Export CSV
          </button>

          <button
            type="button"
            className="button button--secondary"
            onClick={() => void loadAnalytics(range, true)}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? "sakhi-spin" : ""} />{" "}
            {refreshing ? "Syncing..." : "Refresh"}
          </button>
        </div>
      </section>

      {error && (
        <div className="admin-error-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Primary KPI Summary Cards with Real Deltas & Sparklines */}
      <section className="primary-metrics" aria-label="Primary enterprise KPIs">
        <article className="metric-card metric-card--rose">
          <div className="metric-card-top">
            <span className="metric-icon">
              <Users size={18} />
            </span>
            <StatusPill tone="rose">
              +{analytics.userGrowth.newSignups.current} NEW ({range.toUpperCase()})
            </StatusPill>
          </div>
          <div className="metric-label">Total Registered Members</div>
          <div className="metric-value-row">
            <span className="metric-value">{analytics.userGrowth.totalUsers}</span>
            <small className="metric-inline-sub">
              ({analytics.userGrowth.verifiedUsers} verified ·{" "}
              {analytics.userGrowth.pendingUsers} pending)
            </small>
          </div>
          <EChartBox
            height={46}
            ariaLabel="New signups sparkline"
            option={buildSparklineOption(
              series.map((s) => s.newSignups),
              "#B94776",
            )}
          />
          <div className="metric-card-foot">
            <DeltaBadge
              metric={analytics.userGrowth.newSignups}
              comparisonLabel={analytics.comparisonLabel}
            />
            <Link to="/members" className="metric-card-link">
              Directory <ArrowRight size={12} />
            </Link>
          </div>
        </article>

        <article className="metric-card metric-card--violet">
          <div className="metric-card-top">
            <span className="metric-icon">
              <Activity size={18} />
            </span>
            <StatusPill tone="neutral">
              STICKINESS {analytics.userGrowth.dauMauRatioPercent}%
            </StatusPill>
          </div>
          <div className="metric-label">Active Retention (DAU / MAU)</div>
          <div className="metric-value-row">
            <span className="metric-value">
              {analytics.userGrowth.dau} / {analytics.userGrowth.mau}
            </span>
            <small className="metric-inline-sub">
              ({analytics.platformActivity.activeSessions.current} live sessions)
            </small>
          </div>
          <EChartBox
            height={46}
            ariaLabel="Active sessions sparkline"
            option={buildSparklineOption(
              series.map((s) => s.activeSessions),
              "#7B3FA0",
            )}
          />
          <div className="metric-card-foot">
            <DeltaBadge
              metric={analytics.platformActivity.activeSessions}
              comparisonLabel={analytics.comparisonLabel}
            />
            <span>24h / 30d unique</span>
          </div>
        </article>

        <article className="metric-card metric-card--green">
          <div className="metric-card-top">
            <span className="metric-icon">
              <Newspaper size={18} />
            </span>
            <StatusPill tone="green">
              {analytics.platformActivity.communityPosts.current} POSTS IN WINDOW
            </StatusPill>
          </div>
          <div className="metric-label">Community Engagement</div>
          <div className="metric-value-row">
            <span className="metric-value">
              {analytics.platformActivity.postEngagement.current}
            </span>
            <small className="metric-inline-sub">
              interactions · {analytics.platformActivity.totalCirclesAllTime} circles
            </small>
          </div>
          <EChartBox
            height={46}
            ariaLabel="Community engagement sparkline"
            option={buildSparklineOption(
              series.map((s) => s.engagements),
              "#2F855A",
            )}
          />
          <div className="metric-card-foot">
            <DeltaBadge
              metric={analytics.platformActivity.postEngagement}
              comparisonLabel={analytics.comparisonLabel}
            />
            <Link to="/community" className="metric-card-link">
              Feed <ArrowRight size={12} />
            </Link>
          </div>
        </article>

        <article className="metric-card metric-card--amber">
          <div className="metric-card-top">
            <span className="metric-icon">
              <Siren size={18} />
            </span>
            <StatusPill
              tone={
                analytics.safetyOperations.openSafetyReports +
                  analytics.safetyOperations.openDiscreetComplaints >
                0
                  ? "amber"
                  : "green"
              }
            >
              {analytics.safetyOperations.resolutionRatePercent.current}% RESOLVED
            </StatusPill>
          </div>
          <div className="metric-label">Safety &amp; Moderation SLA</div>
          <div className="metric-value-row">
            <span className="metric-value">
              {analytics.safetyOperations.avgResponseMinutes.current > 0
                ? `${analytics.safetyOperations.avgResponseMinutes.current}m`
                : "< 1m"}
            </span>
            <small className="metric-inline-sub">
              avg response · {analytics.safetyOperations.sosIncidents.current} SOS
            </small>
          </div>
          <EChartBox
            height={46}
            ariaLabel="Safety alerts sparkline"
            option={buildSparklineOption(
              series.map((s) => s.safetyAlerts),
              "#D97706",
            )}
          />
          <div className="metric-card-foot">
            <DeltaBadge
              metric={analytics.safetyOperations.avgResponseMinutes}
              comparisonLabel={analytics.comparisonLabel}
              invertGoodDirection
            />
            <Link to="/emergency" className="metric-card-link">
              Safety <ArrowRight size={12} />
            </Link>
          </div>
        </article>
      </section>

      {/* Main ECharts Row: Multi-Series Growth/Activity Spline + Verification Donut */}
      <div className="dashboard-grid dashboard-grid--top">
        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">COHORT &amp; ENGAGEMENT VELOCITY</span>
              <h2>Signups, Active Sessions &amp; Safety Trends ({analytics.rangeLabel})</h2>
              <p>
                Real database event buckets comparing new member registrations, authenticated sessions, community interactions, and safety alerts.
              </p>
            </div>
          </div>
          <EChartBox
            height={310}
            ariaLabel="Multi-series growth and platform activity chart"
            option={growthTrendOption}
          />
        </section>

        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">TRUST &amp; ELIGIBILITY COHORTS</span>
              <h2>Member Verification Breakdown</h2>
              <p>
                Live distribution across Verified, Pending Verification, Rejected, and Restricted/Suspended accounts.
              </p>
            </div>
            <Link to="/verification" className="button button--secondary">
              Review ({analytics.safetyOperations.pendingEligibilityReviews})
            </Link>
          </div>
          <EChartBox
            height={310}
            ariaLabel="Member verification status donut chart"
            option={verificationDonutOption}
          />
        </section>
      </div>

      {/* Second ECharts & Operational Telemetry Row */}
      <div className="dashboard-grid dashboard-grid--bottom">
        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">SAFETY &amp; CONTENT DISTRIBUTION</span>
              <h2>SOS Drills, Incident Reports &amp; Feed Categories</h2>
              <p>
                Breakdown of SOS alerts ({analytics.safetyOperations.liveSosCount} live /{" "}
                {analytics.safetyOperations.testSosCount} test drills), open moderation cases ({analytics.safetyOperations.openSafetyReports}), discreet complaints ({analytics.safetyOperations.openDiscreetComplaints} open), and top community topics.
              </p>
            </div>
          </div>
          <EChartBox
            height={275}
            ariaLabel="Safety alerts and content category breakdown bar chart"
            option={safetyAndContentBarOption}
          />
        </section>

        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">NOTIFICATION &amp; QUEUE HEALTH</span>
              <h2>Delivery Telemetry &amp; Pending Actions</h2>
              <p>
                In-app notification delivery performance and manual eligibility queue status.
              </p>
            </div>
          </div>

          <div className="analytics-subcards-grid">
            <div className="analytics-subcard">
              <div className="analytics-subcard__head">
                <BellRing size={16} />
                <span>Notifications Delivered</span>
              </div>
              <strong>{analytics.platformActivity.notifications.deliveredCount}</strong>
              <small>
                {analytics.platformActivity.notifications.deliveryRatePercent}% delivery rate ·{" "}
                {analytics.platformActivity.notifications.readRatePercent}% read (
                {analytics.platformActivity.notifications.unreadCount} unread)
              </small>
            </div>

            <div className="analytics-subcard">
              <div className="analytics-subcard__head">
                <ShieldCheck size={16} />
                <span>Eligibility Queue</span>
              </div>
              <strong>{queue.length}</strong>
              <small>
                {analytics.userGrowth.pendingUsers} unverified accounts ·{" "}
                <Link to="/verification" style={{ color: "#9B2C5C", fontWeight: 700 }}>
                  Open verification console →
                </Link>
              </small>
            </div>

            <div className="analytics-subcard">
              <div className="analytics-subcard__head">
                <CheckCircle2 size={16} />
                <span>Case Resolution Rate</span>
              </div>
              <strong>
                {analytics.safetyOperations.resolutionRatePercent.current}%
              </strong>
              <small>
                {analytics.safetyOperations.openSafetyReports} open user reports ·{" "}
                {analytics.safetyOperations.openDiscreetComplaints} open discreet cases
              </small>
            </div>

            <div className="analytics-subcard">
              <div className="analytics-subcard__head">
                <Clock3 size={16} />
                <span>All-Time Content Footprint</span>
              </div>
              <strong>{analytics.platformActivity.totalPostsAllTime}</strong>
              <small>
                published posts across {analytics.platformActivity.totalCirclesAllTime} active RR circles
              </small>
            </div>
          </div>
        </section>
      </div>

      {/* Registration Minimum Age Policy Control */}
      {canManageAccounts && <RegistrationPolicyPanel />}

      {/* Recent Administrative & Platform Audit Trail */}
      {analytics.recentAuditEvents.length > 0 && (
        <section className="panel queue-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">IMMUTABLE POSTGRESQL AUDIT TRAIL</span>
              <h2>Recent Administrative &amp; Security Events (`audit_events`)</h2>
              <p>
                Latest recorded governance, verification, visual config, and policy actions with zero PII exposure.
              </p>
            </div>
            <Link to="/audit-security" className="button button--secondary">
              Full audit log <ArrowRight size={14} />
            </Link>
          </div>

          <div className="table-scroll">
            <table className="operations-table">
              <thead>
                <tr>
                  <th>TIMESTAMP</th>
                  <th>ACTOR</th>
                  <th>ACTION</th>
                  <th>TARGET</th>
                  <th>OUTCOME</th>
                </tr>
              </thead>
              <tbody>
                {analytics.recentAuditEvents.slice(0, 12).map((ev) => (
                  <tr key={ev.id}>
                    <td className="table-age">{formatDateTime(ev.createdAt)}</td>
                    <td>
                      <StatusPill tone="neutral">{ev.actorType}</StatusPill>
                    </td>
                    <td>
                      <span className="table-ref">{titleFromAction(ev.action)}</span>
                      <span className="table-category">{ev.action}</span>
                    </td>
                    <td className="table-owner">
                      {ev.targetType
                        ? `${ev.targetType}${ev.targetId ? ` (${ev.targetId.slice(0, 18)})` : ""}`
                        : "Platform"}
                    </td>
                    <td>
                      <StatusPill
                        tone={
                          ev.outcome.toUpperCase().includes("SUCCESS") ||
                          ev.outcome.toUpperCase().includes("ALLOW")
                            ? "green"
                            : "amber"
                        }
                      >
                        {ev.outcome}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
