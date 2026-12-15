
import {
  BookOpen,
  Layers,
  Brain,
  Clock,
  Flame,
  TrendingUp,
} from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  getProgressSummary,
  getRecentActivities,
  getDailyProgress,
} from "../../services/progressService";

export default function Dashboard() {
  const navigate = useNavigate();

  // Progress summary
  const {
    data: progress,
    isLoading: progressLoading,
    error: progressError,
  } = useQuery({
    queryKey: ["progress-summary"],
    queryFn: getProgressSummary,
  });

  // Recent activities
  const {
    data: activities = [],
    isLoading: activitiesLoading,
    error: activitiesError,
  } = useQuery({
    queryKey: ["recent-activities"],
    queryFn: getRecentActivities,
  });

  // Weekly progress
  const {
    data: dailyProgress,
    isLoading: dailyLoading,
    error: dailyError,
  } = useQuery({
    queryKey: ["daily-progress"],
    queryFn: () => getDailyProgress(7),
  });

  const totalStudyHours = progress
    ? (progress.total_study_minutes / 60).toFixed(1)
    : "0.0";

  const weeklyMinutes =
    dailyProgress?.activities.reduce(
      (total, activity) => total + (activity.total_minutes ?? 0),
      0
    ) ?? 0;

  // Weekly target: 20 hours
  const weeklyTargetMinutes = 20 * 60;

  const weeklyPercentage = Math.min(
    Math.round((weeklyMinutes / weeklyTargetMinutes) * 100),
    100
  );

  // Dashboard statistics and navigation destinations
  const stats = [
    {
      title: "Study Hours",
      value: totalStudyHours,
      description: "Total learning time",
      icon: Clock,
      path: "/progress",
    },
    {
      title: "Quizzes Completed",
      value: progress?.total_quizzes ?? 0,
      description: "Total quizzes recorded",
      icon: Brain,
      path: "/quizzes",
    },
    {
      title: "Flashcards Reviewed",
      value: progress?.total_flashcards_reviewed ?? 0,
      description: "Total cards reviewed",
      icon: Layers,
      path: "/flashcards",
    },
    {
      title: "Current Streak",
      value: `${progress?.current_streak ?? 0} days`,
      description: "Consecutive study days",
      icon: Flame,
      path: "/progress",
    },
  ];

  // Navigate when a statistic card is clicked or activated by keyboard
  const handleCardKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    path: string
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      navigate(path);
    }
  };

  // Loading
  if (progressLoading) {
    return (
      <div className="dashboard-page">
        Loading dashboard data...
      </div>
    );
  }

  // Error
  if (progressError) {
    return (
      <div className="dashboard-page">
        <h2>Unable to load dashboard</h2>
        <p>Please check your login and Django server connection.</p>
      </div>
    );
  }

  // Sort and display latest five activities
  const recentActivities = [...activities]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 5);

  return (
    <div className="dashboard-page">

      {/* Welcome section */}
      <div className="welcome-section">
        <div>
          <p className="eyebrow">LEARNING OVERVIEW</p>
          <h1>Welcome back!</h1>
          <p className="welcome-text">
            Continue your learning journey. Every small step counts.
          </p>
        </div>
      </div>

      {/* Statistics cards */}
      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              className="stat-card"
              key={stat.title}
              onClick={() => navigate(stat.path)}
              onKeyDown={(event) =>
                handleCardKeyDown(event, stat.path)
              }
              role="button"
              tabIndex={0}
              aria-label={`Open ${stat.title}`}
            >
              <div className="stat-top">
                <div className="stat-icon">
                  <Icon size={22} />
                </div>
              </div>

              <h2>{stat.value}</h2>
              <h3>{stat.title}</h3>
              <p>{stat.description}</p>
            </div>
          );
        })}
      </div>

      {/* Learning progress and study statistics */}
      <div className="dashboard-grid">

        {/* Weekly learning progress */}
        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Learning Progress</h2>
              <p>Your study activity over the last 7 days</p>
            </div>
            <TrendingUp size={22} />
          </div>

          {dailyLoading ? (
            <p>Loading weekly progress...</p>
          ) : dailyError ? (
            <p>Unable to load weekly progress.</p>
          ) : (
            <div className="progress-content">
              <div
                className="progress-circle"
                style={{
                  background: `conic-gradient(#7664e8 ${weeklyPercentage}%, #eeecf8 ${weeklyPercentage}% 100%)`,
                }}
              >
                <div>
                  <strong>{weeklyPercentage}%</strong>
                  <span>Weekly goal</span>
                </div>
              </div>

              <div className="progress-details">
                <h3>Keep going!</h3>

                <p>
                  You studied {(weeklyMinutes / 60).toFixed(1)} hours
                  during the last 7 days.
                </p>

                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${weeklyPercentage}%`,
                    }}
                  />
                </div>

                <span>
                  {(weeklyMinutes / 60).toFixed(1)} / 20 hours
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Study statistics */}
        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Study Statistics</h2>
              <p>Your learning consistency</p>
            </div>
            <Flame size={22} />
          </div>

          <div className="goal-item">
            <div>
              <strong>Current streak</strong>
              <p>Consecutive days studied</p>
            </div>

            <span className="goal-number">
              {progress?.current_streak ?? 0} days
            </span>
          </div>

          <div className="goal-item">
            <div>
              <strong>Longest streak</strong>
              <p>Your personal record</p>
            </div>

            <span className="goal-number">
              {progress?.longest_streak ?? 0} days
            </span>
          </div>

          <div className="goal-item">
            <div>
              <strong>Total study time</strong>
              <p>All recorded study sessions</p>
            </div>

            <span className="goal-number">
              {totalStudyHours} hrs
            </span>
          </div>
        </section>
      </div>

      {/* Recent activities */}
      <section className="content-card activity-card">
        <div className="section-heading">
          <div>
            <h2>Recent Activities</h2>
            <p>Your latest learning activities</p>
          </div>
          <BookOpen size={22} />
        </div>

        {activitiesLoading ? (
          <p>Loading activities...</p>
        ) : activitiesError ? (
          <p>Unable to load activities.</p>
        ) : recentActivities.length === 0 ? (
          <p>No study activities recorded yet. Start learning!</p>
        ) : (
          recentActivities.map((activity) => (
            <div
              className="activity-item"
              key={activity.id}
              onClick={() =>
                navigate("/progress", {
                  state: {
                    activityId: activity.id,
                  },
                })
              }
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" ||
                  event.key === " "
                ) {
                  event.preventDefault();

                  navigate("/progress", {
                    state: {
                      activityId: activity.id,
                    },
                  });
                }
              }}
              aria-label={`View ${activity.activity_type || "study activity"} details`}
            >
              <div className="activity-icon">
                <BookOpen size={20} />
              </div>

              <div className="activity-info">
                <strong>
                  {(activity.activity_type || "Study activity")
                    .replace(/_/g, " ")}
                </strong>

                <span>
                  {activity.count} activity record(s)
                  {" · "}
                  {activity.duration_minutes} minutes
                </span>
              </div>

              <span className="activity-time">
                {activity.activity_date}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
