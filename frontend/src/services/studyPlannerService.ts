
import api from "./api";

export interface StudySession {
  id: number;
  study_plan: number;
  title: string;
  description: string;
  scheduled_date: string;
  start_time: string | null;
  duration_minutes: number;
  status: "pending" | "in_progress" | "completed" | "skipped";
  completed_at: string | null;
  created_at: string;
}

export interface StudyPlan {
  id: number;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  status: "active" | "completed" | "cancelled";
  session_count: number;
  sessions: StudySession[];
  created_at: string;
  updated_at: string;
}

export interface StudyGoal {
  id: number;
  title: string;
  target_minutes: number;
  start_date: string;
  end_date: string;
  status: "active" | "completed" | "cancelled";
  created_at: string;
}

export interface StudyReminder {
  id: number;
  user: number;
  session: number | null;
  session_title?: string;
  title: string;
  message: string;
  reminder_time: string;
  status: "pending" | "sent" | "cancelled";
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlannerSummary {
  total_plans: number;
  active_plans: number;
  total_sessions: number;
  completed_sessions: number;
  pending_sessions: number;
  total_study_minutes: number;
  total_goals: number;
  active_goals: number;
}

export interface StudyPlanPayload {
  title: string;
  description: string;
  start_date: string;
  end_date: string;
}

export interface StudySessionPayload {
  study_plan: number;
  title: string;
  description: string;
  scheduled_date: string;
  start_time: string | null;
  duration_minutes: number;
}

export interface StudyGoalPayload {
  title: string;
  target_minutes: number;
  start_date: string;
  end_date: string;
}

export interface StudyReminderPayload {
  session: number | null;
  title: string;
  message: string;
  reminder_time: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

function extractList<T>(data: T[] | PaginatedResponse<T>): T[] {
  return Array.isArray(data) ? data : data.results ?? [];
}

// Summary
export const getPlannerSummary = async (): Promise<PlannerSummary> => {
  const response = await api.get("/study-planner/summary/");
  return response.data;
};

// Study Plans
export const getStudyPlans = async (): Promise<StudyPlan[]> => {
  const response = await api.get("/study-planner/plans/");
  return extractList<StudyPlan>(response.data);
};

export const createStudyPlan = async (
  payload: StudyPlanPayload
): Promise<StudyPlan> => {
  const response = await api.post("/study-planner/plans/", payload);
  return response.data;
};

export const updateStudyPlan = async (
  id: number,
  payload: Partial<StudyPlanPayload>
): Promise<StudyPlan> => {
  const response = await api.patch(`/study-planner/plans/${id}/`, payload);
  return response.data;
};

export const deleteStudyPlan = async (id: number): Promise<void> => {
  await api.delete(`/study-planner/plans/${id}/`);
};

// Study Sessions
export const getStudySessions = async (): Promise<StudySession[]> => {
  const response = await api.get("/study-planner/sessions/");
  return extractList<StudySession>(response.data);
};

export const createStudySession = async (
  payload: StudySessionPayload
): Promise<StudySession> => {
  const response = await api.post("/study-planner/sessions/", payload);
  return response.data;
};

export const updateStudySession = async (
  id: number,
  payload: Partial<StudySessionPayload>
): Promise<StudySession> => {
  const response = await api.patch(`/study-planner/sessions/${id}/`, payload);
  return response.data;
};

export const deleteStudySession = async (id: number): Promise<void> => {
  await api.delete(`/study-planner/sessions/${id}/`);
};

export const completeStudySession = async (id: number) => {
  const response = await api.post(
    `/study-planner/sessions/${id}/complete/`
  );
  return response.data;
};

// Study Goals
export const getStudyGoals = async (): Promise<StudyGoal[]> => {
  const response = await api.get("/study-planner/goals/");
  return extractList<StudyGoal>(response.data);
};

export const createStudyGoal = async (
  payload: StudyGoalPayload
): Promise<StudyGoal> => {
  const response = await api.post("/study-planner/goals/", payload);
  return response.data;
};

export const updateStudyGoal = async (
  id: number,
  payload: Partial<StudyGoalPayload>
): Promise<StudyGoal> => {
  const response = await api.patch(`/study-planner/goals/${id}/`, payload);
  return response.data;
};

export const deleteStudyGoal = async (id: number): Promise<void> => {
  await api.delete(`/study-planner/goals/${id}/`);
};

export const completeStudyGoal = async (id: number) => {
  const response = await api.post(`/study-planner/goals/${id}/complete/`);
  return response.data;
};

// Reminders
export const getStudyReminders = async (): Promise<StudyReminder[]> => {
  const response = await api.get("/study-planner/reminders/");
  return extractList<StudyReminder>(response.data);
};

export const createStudyReminder = async (
  payload: StudyReminderPayload
): Promise<StudyReminder> => {
  const response = await api.post("/study-planner/reminders/", payload);
  return response.data;
};

export const updateStudyReminder = async (
  id: number,
  payload: Partial<StudyReminderPayload>
): Promise<StudyReminder> => {
  const response = await api.patch(
    `/study-planner/reminders/${id}/`,
    payload
  );
  return response.data;
};

export const deleteStudyReminder = async (id: number): Promise<void> => {
  await api.delete(`/study-planner/reminders/${id}/`);
};
