
import { useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  Clock,
  Brain,
  Layers,
  Flame,
  Trophy,
  BookOpen,
  FileText,
  File,
  CalendarDays,
  RefreshCw,
  Loader2,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import {
  getProgressSummary,
  getDailyProgress,
  getActivityBreakdown,
  getRecentActivities,
  type StudyActivity,
} from "../../services/progressService";

import "./Progress.css";

type Period = 7 | 30;

const ACTIVITY_LABELS: Record<string, string> = {
  quiz: "Quizzes",
  flashcard: "Flashcards",
  study_session: "Study Sessions",
  note: "Notes",
  document: "Documents",
};

const ACTIVITY_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
];

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (hours > 0 && remaining > 0) {
    return `${hours}h ${remaining}m`;
  }

  if (hours > 0) {
    return `${hours}h`;
  }

  return `${remaining}m`;
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function getActivityIcon(type: string) {
  switch (type) {
    case "quiz":
      return <Brain size={18} />;

    case "flashcard":
      return <Layers size={18} />;

    case "study_session":
      return <BookOpen size={18} />;

    case "note":
      return <FileText size={18} />;

    case "document":
      return <File size={18} />;

    default:
      return <CalendarDays size={18} />;
  }
}

function getErrorMessage(error: unknown): string {
  const err = error as {
    response?: {
      data?: Record<string, unknown>;
    };
    message?: string;
  };

  const data = err.response?.data;

  if (data) {
    return Object.entries(data)
      .map(([key, value]) => {
        const message =
          typeof value === "string"
            ? value
            : Array.isArray(value)
              ? value.join(", ")
              : JSON.stringify(value);

        return `${key}: ${message}`;
      })
      .join(" | ");
  }

  return err.message || "Unable to load progress data.";
}

// Generate chart dates using the dates returned by Django.
function buildDailyChartData(
  startDate: string,
  days: number,
  activities: {
    activity_date: string;
    total_minutes: number | null;
    total_count: number | null;
  }[]
) {
  const activityMap = new Map(
    activities.map((activity) => [
      activity.activity_date,
      activity,
    ])
  );

  const start = new Date(`${startDate}T00:00:00Z`);

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start);

    date.setUTCDate(start.getUTCDate() + index);

    const dateKey = [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");

    const existing = activityMap.get(dateKey);

    return {
      date: dateKey,
      label:
        days === 7
          ? date.toLocaleDateString(undefined, {
              weekday: "short",
              timeZone: "UTC",
            })
          : date.toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            }),
      minutes: existing?.total_minutes ?? 0,
      activities: existing?.total_count ?? 0,
    };
  });
}

export default function Progress() {
  const [period, setPeriod] = useState<Period>(7);

  // Overall progress
  const summaryQuery = useQuery({
    queryKey: ["progressSummary"],
    queryFn: getProgressSummary,
  });

  // Daily progress
  const dailyQuery = useQuery({
    queryKey: ["dailyProgress", period],
    queryFn: () => getDailyProgress(period),
  });

  // Activity breakdown
  const breakdownQuery = useQuery({
    queryKey: ["activityBreakdown"],
    queryFn: getActivityBreakdown,
  });

  // Recent activities
  const activitiesQuery = useQuery({
    queryKey: ["recentActivities"],
    queryFn: getRecentActivities,
  });

  const summary = summaryQuery.data;

  const dailyActivities = dailyQuery.data?.activities ?? [];

  const breakdown = breakdownQuery.data ?? [];

  const activities = activitiesQuery.data ?? [];

  const loading =
    summaryQuery.isLoading ||
    dailyQuery.isLoading ||
    breakdownQuery.isLoading ||
    activitiesQuery.isLoading;

  const error =
    summaryQuery.error ||
    dailyQuery.error ||
    breakdownQuery.error ||
    activitiesQuery.error;

  // Daily chart data
  const dailyChartData = dailyQuery.data
    ? buildDailyChartData(
        dailyQuery.data.start_date,
        period,
        dailyActivities
      )
    : [];

  // Activity breakdown chart data
  const breakdownChartData = breakdown.map((item) => ({
    name: ACTIVITY_LABELS[item.activity_type] ?? item.activity_type,
    value: item.total_count ?? 0,
    minutes: item.total_minutes ?? 0,
  }));

  const refreshAll = () => {
    void Promise.all([
      summaryQuery.refetch(),
      dailyQuery.refetch(),
      breakdownQuery.refetch(),
      activitiesQuery.refetch(),
    ]);
  };

  if (loading) {
    return (
      <div className="progress-loading">
        <Loader2 size={30} className="progress-spinner" />
        <p>Loading your learning progress...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="progress-page">
        <div className="progress-error">
          <p>{getErrorMessage(error)}</p>

          <button type="button" onClick={refreshAll}>
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="progress-page">
      {/* Page heading */}
      <div className="progress-header">
        <div>
          <span className="progress-eyebrow">
            YOUR LEARNING JOURNEY
          </span>

          <h1>My Progress</h1>

          <p>
            Track your study activities and celebrate your achievements.
          </p>
        </div>

        <button
          type="button"
          className="progress-refresh"
          onClick={refreshAll}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="progress-stats-grid">
        <StatCard
          icon={<Clock />}
          label="Total Study Time"
          value={formatMinutes(summary?.total_study_minutes ?? 0)}
          description="Time spent studying"
          color="purple"
        />

        <StatCard
          icon={<Brain />}
          label="Quizzes Completed"
          value={summary?.total_quizzes ?? 0}
          description="Total quizzes"
          color="blue"
        />

        <StatCard
          icon={<Layers />}
          label="Flashcards Reviewed"
          value={summary?.total_flashcards_reviewed ?? 0}
          description="Total reviews"
          color="green"
        />

        <StatCard
          icon={<Flame />}
          label="Current Streak"
          value={`${summary?.current_streak ?? 0} days`}
          description="Keep learning every day"
          color="orange"
        />

        <StatCard
          icon={<Trophy />}
          label="Longest Streak"
          value={`${summary?.longest_streak ?? 0} days`}
          description="Your personal best"
          color="pink"
        />
      </div>

      {/* Charts */}
      <div className="progress-chart-grid">
        {/* Daily study activity */}
        <section className="progress-panel daily-panel">
          <div className="progress-panel-header">
            <div>
              <h2>Study Activity</h2>
              <p>Minutes spent studying each day</p>
            </div>

            <select
              value={period}
              onChange={(event) =>
                setPeriod(Number(event.target.value) as Period)
              }
              aria-label="Select progress period"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>

          <div className="progress-chart">
            {dailyChartData.length === 0 ? (
              <div className="progress-no-chart">
                No daily progress data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyChartData}
                  margin={{
                    top: 10,
                    right: 10,
                    left: -15,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    interval={period === 30 ? 4 : 0}
                  />

                  <YAxis
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />

                  <Tooltip
                    formatter={(value) => [
                      `${Number(value)} minutes`,
                      "Study time",
                    ]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />

                  <Bar
                    dataKey="minutes"
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={35}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Activity breakdown */}
        <section className="progress-panel breakdown-panel">
          <div className="progress-panel-header">
            <div>
              <h2>Activity Breakdown</h2>
              <p>Activities by category</p>
            </div>
          </div>

          {breakdownChartData.length === 0 ||
          breakdownChartData.every((item) => item.value === 0) ? (
            <div className="progress-no-chart">
              No activity breakdown available yet.
            </div>
          ) : (
            <>
              <div className="progress-pie-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdownChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {breakdownChartData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={
                            ACTIVITY_COLORS[
                              index % ACTIVITY_COLORS.length
                            ]
                          }
                        />
                      ))}
                    </Pie>

                    <Tooltip />

                    <Legend
                      verticalAlign="bottom"
                      height={40}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="progress-breakdown-list">
                {breakdownChartData.map((item, index) => (
                  <div
                    className="progress-breakdown-row"
                    key={item.name}
                  >
                    <span
                      className="breakdown-dot"
                      style={{
                        backgroundColor:
                          ACTIVITY_COLORS[
                            index % ACTIVITY_COLORS.length
                          ],
                      }}
                    />

                    <span>{item.name}</span>

                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Recent activities */}
      <section className="progress-panel recent-panel">
        <div className="progress-panel-header">
          <div>
            <h2>Recent Activities</h2>
            <p>Your latest learning activities</p>
          </div>
        </div>

        {activities.length === 0 ? (
          <div className="progress-empty">
            <BookOpen size={30} />

            <h3>No activities yet</h3>

            <p>
              Start studying to see your learning activity here.
            </p>
          </div>
        ) : (
          <div className="progress-activity-list">
            {activities.slice(0, 10).map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// Statistics card
function StatCard({
  icon,
  label,
  value,
  description,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  description: string;
  color: string;
}) {
  return (
    <div className="progress-stat-card">
      <div className={`progress-stat-icon ${color}`}>
        {icon}
      </div>

      <div className="progress-stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </div>
  );
}

// Recent activity row
function ActivityRow({
  activity,
}: {
  activity: StudyActivity;
}) {
  return (
    <div className="progress-activity-row">
      <div className="progress-activity-icon">
        {getActivityIcon(activity.activity_type)}
      </div>

      <div className="progress-activity-info">
        <strong>
          {ACTIVITY_LABELS[activity.activity_type] ??
            activity.activity_type}
        </strong>

        <span>{formatDate(activity.activity_date)}</span>
      </div>

      <div className="progress-activity-duration">
        <strong>
          {formatMinutes(activity.duration_minutes)}
        </strong>

        <span>{activity.count} activity count</span>
      </div>
    </div>
  );
}
