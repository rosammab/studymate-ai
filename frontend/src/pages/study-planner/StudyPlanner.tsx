
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarDays,
  Clock,
  Target,
  Bell,
  CheckCircle2,
  Plus,
  Trash2,
  Loader2,
} from "lucide-react";

import {
  getPlannerSummary,
  getStudyPlans,
  getStudySessions,
  getStudyGoals,
  getStudyReminders,
  createStudyPlan,
  deleteStudyPlan,
  createStudySession,
  deleteStudySession,
  completeStudySession,
  createStudyGoal,
  deleteStudyGoal,
  completeStudyGoal,
  createStudyReminder,
  deleteStudyReminder,
  type StudyPlan,
  type StudySession,
} from "../../services/studyPlannerService";

import "./StudyPlanner.css";

type Tab = "plans" | "sessions" | "goals" | "reminders";

const today = new Date().toISOString().slice(0, 10);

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
        const message = Array.isArray(value)
          ? value.join(", ")
          : typeof value === "string"
            ? value
            : JSON.stringify(value);

        return `${key}: ${message}`;
      })
      .join(" | ");
  }

  return err.message || "Something went wrong. Please try again.";
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (hours && remaining) return `${hours}h ${remaining}m`;
  if (hours) return `${hours}h`;
  return `${remaining}m`;
}

export default function StudyPlanner() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<Tab>("plans");
  const [errorMessage, setErrorMessage] = useState("");

  const [planForm, setPlanForm] = useState({
    title: "",
    description: "",
    start_date: today,
    end_date: today,
  });

  const [sessionForm, setSessionForm] = useState({
    study_plan: "",
    title: "",
    description: "",
    scheduled_date: today,
    start_time: "",
    duration_minutes: "60",
  });

  const [goalForm, setGoalForm] = useState({
    title: "",
    target_minutes: "600",
    start_date: today,
    end_date: today,
  });

  const [reminderForm, setReminderForm] = useState({
    session: "",
    title: "",
    message: "",
    reminder_time: "",
  });

  const summaryQuery = useQuery({
    queryKey: ["studyPlannerSummary"],
    queryFn: getPlannerSummary,
  });

  const plansQuery = useQuery({
    queryKey: ["studyPlans"],
    queryFn: getStudyPlans,
  });

  const sessionsQuery = useQuery({
    queryKey: ["studySessions"],
    queryFn: getStudySessions,
  });

  const goalsQuery = useQuery({
    queryKey: ["studyGoals"],
    queryFn: getStudyGoals,
  });

  const remindersQuery = useQuery({
    queryKey: ["studyReminders"],
    queryFn: getStudyReminders,
  });

  const refreshAll = async () => {
    setErrorMessage("");

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["studyPlannerSummary"] }),
      queryClient.invalidateQueries({ queryKey: ["studyPlans"] }),
      queryClient.invalidateQueries({ queryKey: ["studySessions"] }),
      queryClient.invalidateQueries({ queryKey: ["studyGoals"] }),
      queryClient.invalidateQueries({ queryKey: ["studyReminders"] }),
    ]);
  };

  const handleError = (error: unknown) => {
    setErrorMessage(getErrorMessage(error));
  };

  const planMutation = useMutation({
    mutationFn: createStudyPlan,
    onSuccess: async () => {
      setPlanForm({
        title: "",
        description: "",
        start_date: today,
        end_date: today,
      });
      await refreshAll();
    },
    onError: handleError,
  });

  const deletePlanMutation = useMutation({
    mutationFn: deleteStudyPlan,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const sessionMutation = useMutation({
    mutationFn: createStudySession,
    onSuccess: async () => {
      setSessionForm({
        study_plan: "",
        title: "",
        description: "",
        scheduled_date: today,
        start_time: "",
        duration_minutes: "60",
      });
      await refreshAll();
    },
    onError: handleError,
  });

  const deleteSessionMutation = useMutation({
    mutationFn: deleteStudySession,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const completeSessionMutation = useMutation({
    mutationFn: completeStudySession,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const goalMutation = useMutation({
    mutationFn: createStudyGoal,
    onSuccess: async () => {
      setGoalForm({
        title: "",
        target_minutes: "600",
        start_date: today,
        end_date: today,
      });
      await refreshAll();
    },
    onError: handleError,
  });

  const deleteGoalMutation = useMutation({
    mutationFn: deleteStudyGoal,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const completeGoalMutation = useMutation({
    mutationFn: completeStudyGoal,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const reminderMutation = useMutation({
    mutationFn: createStudyReminder,
    onSuccess: async () => {
      setReminderForm({
        session: "",
        title: "",
        message: "",
        reminder_time: "",
      });
      await refreshAll();
    },
    onError: handleError,
  });

  const deleteReminderMutation = useMutation({
    mutationFn: deleteStudyReminder,
    onSuccess: refreshAll,
    onError: handleError,
  });

  const summary = summaryQuery.data;
  const plans = plansQuery.data ?? [];
  const sessions = sessionsQuery.data ?? [];
  const goals = goalsQuery.data ?? [];
  const reminders = remindersQuery.data ?? [];

  const isLoading =
    summaryQuery.isLoading ||
    plansQuery.isLoading ||
    sessionsQuery.isLoading ||
    goalsQuery.isLoading ||
    remindersQuery.isLoading;

  const handleCreatePlan = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    planMutation.mutate(planForm);
  };

  const handleCreateSession = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    sessionMutation.mutate({
      ...sessionForm,
      study_plan: Number(sessionForm.study_plan),
      start_time: sessionForm.start_time || null,
      duration_minutes: Number(sessionForm.duration_minutes),
    });
  };

  const handleCreateGoal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    goalMutation.mutate({
      ...goalForm,
      target_minutes: Number(goalForm.target_minutes),
    });
  };

  const handleCreateReminder = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    reminderMutation.mutate({
      ...reminderForm,
      session: reminderForm.session
        ? Number(reminderForm.session)
        : null,
      reminder_time: new Date(reminderForm.reminder_time).toISOString(),
    });
  };

  const confirmDelete = (label: string) =>
    window.confirm(`Are you sure you want to delete this ${label}?`);

  if (isLoading) {
    return (
      <div className="planner-loading">
        <Loader2 className="spin" size={28} />
        <p>Loading your study planner...</p>
      </div>
    );
  }

  return (
    <div className="study-planner-page">
      <div className="planner-heading">
        <div>
          <span className="planner-eyebrow">ORGANIZE YOUR LEARNING</span>
          <h1>Study Planner</h1>
          <p>Plan your study sessions, track your goals, and stay consistent.</p>
        </div>
      </div>

      {errorMessage && (
        <div className="planner-error" role="alert">
          {errorMessage}
          <button type="button" onClick={() => setErrorMessage("")}>
            Dismiss
          </button>
        </div>
      )}

      <div className="planner-stats">
        <StatCard
          icon={<BookOpen />}
          label="Total Plans"
          value={summary?.total_plans ?? 0}
        />
        <StatCard
          icon={<CalendarDays />}
          label="Active Plans"
          value={summary?.active_plans ?? 0}
        />
        <StatCard
          icon={<CheckCircle2 />}
          label="Completed Sessions"
          value={summary?.completed_sessions ?? 0}
        />
        <StatCard
          icon={<Clock />}
          label="Study Time"
          value={formatMinutes(summary?.total_study_minutes ?? 0)}
        />
        <StatCard
          icon={<Target />}
          label="Active Goals"
          value={summary?.active_goals ?? 0}
        />
      </div>

      <div className="planner-tabs">
        {(
          [
            ["plans", "Study Plans"],
            ["sessions", "Sessions"],
            ["goals", "Goals"],
            ["reminders", "Reminders"],
          ] as [Tab, string][]
        ).map(([tab, label]) => (
          <button
            type="button"
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "plans" && (
        <section className="planner-section">
          <div className="planner-section-heading">
            <div>
              <h2>My Study Plans</h2>
              <p>Create a plan for a subject, course, or learning goal.</p>
            </div>
          </div>

          <form className="planner-form" onSubmit={handleCreatePlan}>
            <h3><Plus size={18} /> Create Study Plan</h3>
            <div className="planner-form-grid">
              <Field label="Plan title">
                <input
                  required
                  maxLength={255}
                  value={planForm.title}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, title: e.target.value })
                  }
                  placeholder="e.g. Python Interview Preparation"
                />
              </Field>

              <Field label="Description">
                <input
                  value={planForm.description}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, description: e.target.value })
                  }
                  placeholder="What do you want to learn?"
                />
              </Field>

              <Field label="Start date">
                <input
                  type="date"
                  required
                  value={planForm.start_date}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, start_date: e.target.value })
                  }
                />
              </Field>

              <Field label="End date">
                <input
                  type="date"
                  required
                  min={planForm.start_date}
                  value={planForm.end_date}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, end_date: e.target.value })
                  }
                />
              </Field>
            </div>

            <button
              className="planner-primary-button"
              disabled={planMutation.isPending}
            >
              {planMutation.isPending ? "Creating..." : "Create Plan"}
            </button>
          </form>

          <div className="planner-card-list">
            {plans.length === 0 ? (
              <EmptyState message="No study plans yet. Create your first plan above." />
            ) : (
              plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  onDelete={() =>
                    confirmDelete("study plan") &&
                    deletePlanMutation.mutate(plan.id)
                  }
                />
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === "sessions" && (
        <section className="planner-section">
          <div className="planner-section-heading">
            <div>
              <h2>Study Sessions</h2>
              <p>Schedule individual sessions inside your study plans.</p>
            </div>
          </div>

          <form className="planner-form" onSubmit={handleCreateSession}>
            <h3><Plus size={18} /> Add Study Session</h3>
            <div className="planner-form-grid">
              <Field label="Study plan">
                <select
                  required
                  value={sessionForm.study_plan}
                  onChange={(e) =>
                    setSessionForm({
                      ...sessionForm,
                      study_plan: e.target.value,
                    })
                  }
                >
                  <option value="">Select a study plan</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.title}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Session title">
                <input
                  required
                  maxLength={255}
                  value={sessionForm.title}
                  onChange={(e) =>
                    setSessionForm({ ...sessionForm, title: e.target.value })
                  }
                  placeholder="e.g. Practice Python loops"
                />
              </Field>

              <Field label="Description">
                <input
                  value={sessionForm.description}
                  onChange={(e) =>
                    setSessionForm({
                      ...sessionForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Session details"
                />
              </Field>

              <Field label="Scheduled date">
                <input
                  type="date"
                  required
                  value={sessionForm.scheduled_date}
                  onChange={(e) =>
                    setSessionForm({
                      ...sessionForm,
                      scheduled_date: e.target.value,
                    })
                  }
                />
              </Field>

              <Field label="Start time">
                <input
                  type="time"
                  value={sessionForm.start_time}
                  onChange={(e) =>
                    setSessionForm({
                      ...sessionForm,
                      start_time: e.target.value,
                    })
                  }
                />
              </Field>

              <Field label="Duration (minutes)">
                <input
                  type="number"
                  min="1"
                  required
                  value={sessionForm.duration_minutes}
                  onChange={(e) =>
                    setSessionForm({
                      ...sessionForm,
                      duration_minutes: e.target.value,
                    })
                  }
                />
              </Field>
            </div>

            <button
              className="planner-primary-button"
              disabled={sessionMutation.isPending || plans.length === 0}
            >
              {sessionMutation.isPending ? "Creating..." : "Add Session"}
            </button>
            {plans.length === 0 && (
              <p className="planner-hint">Create a study plan before adding a session.</p>
            )}
          </form>

          <div className="planner-card-list">
            {sessions.length === 0 ? (
              <EmptyState message="No study sessions created yet." />
            ) : (
              sessions.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  plan={plans.find((p) => p.id === session.study_plan)}
                  onComplete={() => completeSessionMutation.mutate(session.id)}
                  onDelete={() =>
                    confirmDelete("study session") &&
                    deleteSessionMutation.mutate(session.id)
                  }
                  completing={completeSessionMutation.isPending}
                />
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === "goals" && (
        <section className="planner-section">
          <div className="planner-section-heading">
            <div>
              <h2>Study Goals</h2>
              <p>Set a target number of study minutes and track your progress.</p>
            </div>
          </div>

          <form className="planner-form" onSubmit={handleCreateGoal}>
            <h3><Plus size={18} /> Create Study Goal</h3>
            <div className="planner-form-grid">
              <Field label="Goal title">
                <input
                  required
                  maxLength={255}
                  value={goalForm.title}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, title: e.target.value })
                  }
                  placeholder="e.g. Complete Django revision"
                />
              </Field>

              <Field label="Target minutes">
                <input
                  type="number"
                  min="1"
                  required
                  value={goalForm.target_minutes}
                  onChange={(e) =>
                    setGoalForm({
                      ...goalForm,
                      target_minutes: e.target.value,
                    })
                  }
                />
              </Field>

              <Field label="Start date">
                <input
                  type="date"
                  required
                  value={goalForm.start_date}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, start_date: e.target.value })
                  }
                />
              </Field>

              <Field label="End date">
                <input
                  type="date"
                  required
                  min={goalForm.start_date}
                  value={goalForm.end_date}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, end_date: e.target.value })
                  }
                />
              </Field>
            </div>

            <button
              className="planner-primary-button"
              disabled={goalMutation.isPending}
            >
              {goalMutation.isPending ? "Creating..." : "Create Goal"}
            </button>
          </form>

          <div className="planner-card-list">
            {goals.length === 0 ? (
              <EmptyState message="No study goals yet. Create your first goal above." />
            ) : (
              goals.map((goal) => (
                <div className="planner-item-card" key={goal.id}>
                  <div className="planner-item-main">
                    <div className="planner-item-icon goal-icon">
                      <Target size={20} />
                    </div>
                    <div>
                      <h3>{goal.title}</h3>
                      <p>
                        Target: {formatMinutes(goal.target_minutes)} ·{" "}
                        {formatDate(goal.start_date)} – {formatDate(goal.end_date)}
                      </p>
                      <StatusBadge status={goal.status} />
                    </div>
                  </div>

                  <div className="planner-item-actions">
                    {goal.status === "active" && (
                      <button
                        type="button"
                        className="planner-complete-button"
                        onClick={() => completeGoalMutation.mutate(goal.id)}
                      >
                        <CheckCircle2 size={16} /> Complete
                      </button>
                    )}
                    <button
                      type="button"
                      className="planner-icon-button danger"
                      aria-label="Delete goal"
                      onClick={() =>
                        confirmDelete("study goal") &&
                        deleteGoalMutation.mutate(goal.id)
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === "reminders" && (
        <section className="planner-section">
          <div className="planner-section-heading">
            <div>
              <h2>Study Reminders</h2>
              <p>Create reminders for your upcoming study activities.</p>
            </div>
          </div>

          <form className="planner-form" onSubmit={handleCreateReminder}>
            <h3><Plus size={18} /> Create Reminder</h3>
            <div className="planner-form-grid">
              <Field label="Reminder title">
                <input
                  required
                  maxLength={200}
                  value={reminderForm.title}
                  onChange={(e) =>
                    setReminderForm({ ...reminderForm, title: e.target.value })
                  }
                  placeholder="e.g. Start my study session"
                />
              </Field>

              <Field label="Related session (optional)">
                <select
                  value={reminderForm.session}
                  onChange={(e) =>
                    setReminderForm({
                      ...reminderForm,
                      session: e.target.value,
                    })
                  }
                >
                  <option value="">No related session</option>
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.title}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Reminder date and time">
                <input
                  type="datetime-local"
                  required
                  min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                  value={reminderForm.reminder_time}
                  onChange={(e) =>
                    setReminderForm({
                      ...reminderForm,
                      reminder_time: e.target.value,
                    })
                  }
                />
              </Field>

              <Field label="Message">
                <input
                  value={reminderForm.message}
                  onChange={(e) =>
                    setReminderForm({
                      ...reminderForm,
                      message: e.target.value,
                    })
                  }
                  placeholder="Optional reminder message"
                />
              </Field>
            </div>

            <button
              className="planner-primary-button"
              disabled={reminderMutation.isPending}
            >
              {reminderMutation.isPending ? "Creating..." : "Create Reminder"}
            </button>
          </form>

          <div className="planner-card-list">
            {reminders.length === 0 ? (
              <EmptyState message="No reminders created yet." />
            ) : (
              reminders.map((reminder) => (
                <div className="planner-item-card" key={reminder.id}>
                  <div className="planner-item-main">
                    <div className="planner-item-icon reminder-icon">
                      <Bell size={20} />
                    </div>
                    <div>
                      <h3>{reminder.title}</h3>
                      <p>{reminder.message || "No additional message"}</p>
                      <p>
                        {new Date(reminder.reminder_time).toLocaleString()}
                      </p>
                      {reminder.session_title && (
                        <p>Session: {reminder.session_title}</p>
                      )}
                      <StatusBadge status={reminder.status} />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="planner-icon-button danger"
                    aria-label="Delete reminder"
                    onClick={() =>
                      confirmDelete("reminder") &&
                      deleteReminderMutation.mutate(reminder.id)
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="planner-stat-card">
      <div className="planner-stat-icon">{icon}</div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="planner-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function EmptyState({ message }: { message: string }) {
  return <div className="planner-empty-state">{message}</div>;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`planner-status status-${status}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function PlanCard({
  plan,
  onDelete,
}: {
  plan: StudyPlan;
  onDelete: () => void;
}) {
  return (
    <div className="planner-item-card">
      <div className="planner-item-main">
        <div className="planner-item-icon plan-icon">
          <BookOpen size={20} />
        </div>
        <div>
          <h3>{plan.title}</h3>
          <p>{plan.description || "No description provided"}</p>
          <p>
            {formatDate(plan.start_date)} – {formatDate(plan.end_date)}
          </p>
          <p>{plan.session_count} sessions</p>
          <StatusBadge status={plan.status} />
        </div>
      </div>

      <button
        type="button"
        className="planner-icon-button danger"
        aria-label="Delete study plan"
        onClick={onDelete}
      >
        <Trash2 size={17} />
      </button>
    </div>
  );
}

function SessionCard({
  session,
  plan,
  onComplete,
  onDelete,
  completing,
}: {
  session: StudySession;
  plan?: StudyPlan;
  onComplete: () => void;
  onDelete: () => void;
  completing: boolean;
}) {
  return (
    <div className="planner-item-card">
      <div className="planner-item-main">
        <div className="planner-item-icon session-icon">
          <CalendarDays size={20} />
        </div>
        <div>
          <h3>{session.title}</h3>
          <p>{session.description || "No description provided"}</p>
          <p>
            {plan?.title ? `${plan.title} · ` : ""}
            {formatDate(session.scheduled_date)}
            {session.start_time ? ` · ${session.start_time.slice(0, 5)}` : ""}
          </p>
          <p>Duration: {formatMinutes(session.duration_minutes)}</p>
          <StatusBadge status={session.status} />
        </div>
      </div>

      <div className="planner-item-actions">
        {session.status !== "completed" && (
          <button
            type="button"
            className="planner-complete-button"
            disabled={completing}
            onClick={onComplete}
          >
            <CheckCircle2 size={16} /> Complete
          </button>
        )}
        <button
          type="button"
          className="planner-icon-button danger"
          aria-label="Delete session"
          onClick={onDelete}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </div>
  );
}
