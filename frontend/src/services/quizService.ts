
import api from "./api";

// ===================================
// QUIZ INTERFACES
// ===================================

export interface Quiz {
  id: number;
  user: string;
  title: string;
  description: string;
  creation_type: "manual" | "ai";
  source_document: number | null;
  difficulty: "easy" | "medium" | "hard";
  question_count: number;
  created_at: string;
  updated_at: string;
}

export interface QuizOption {
  id: number;
  option_text: string;
}

export interface QuizQuestion {
  id: number;
  question_text: string;
  marks: number;
  options: QuizOption[];
}

export interface QuizDetails {
  id: number;
  user: string;
  title: string;
  description: string;
  creation_type: "manual" | "ai";
  source_document: number | null;
  difficulty: "easy" | "medium" | "hard";
  question_count?: number;
  total_marks?: number;
  questions: QuizQuestion[];
  created_at: string;
  updated_at?: string;
}

// ===================================
// QUIZ FORM INTERFACES
// ===================================

export interface QuizFormData {
  title: string;
  description: string;
}

export interface QuestionFormData {
  question_text: string;
  marks: number;
}

export interface OptionFormData {
  option_text: string;
  is_correct: boolean;
}

// ===================================
// AI QUIZ INTERFACES
// ===================================

export type QuizDifficulty = "easy" | "medium" | "hard";

export interface AIQuizOption {
  option_text: string;
  is_correct: boolean;
}

export interface AIQuizQuestion {
  question_text: string;
  marks: number;
  explanation: string;
  options: AIQuizOption[];
}

export interface AIQuizGenerateRequest {
  document_id: number;
  question_count: number;
  difficulty: QuizDifficulty;
  action: "preview";
}

export interface AIQuizPreviewResponse {
  message: string;
  action: "preview";
  document_id: number;
  document_title: string;
  difficulty: QuizDifficulty;
  question_count: number;
  questions: AIQuizQuestion[];
}

export interface AIQuizSaveRequest {
  document_id: number;
  difficulty: QuizDifficulty;
  action: "save";
  questions: AIQuizQuestion[];
}

export interface AIQuizSaveResponse {
  message: string;
  quiz_id: number;
  title: string;
  creation_type: "ai";
  source_document: number;
  difficulty: QuizDifficulty;
  question_count: number;
}

// ===================================
// QUIZ SUBMISSION INTERFACES
// ===================================

export interface QuizSubmissionData {
  answers: {
    question: number;
    selected_option: number | null;
  }[];
}

export interface QuizSubmissionResult {
  message: string;
  attempt_id: number;
  quiz_id?: number;
  quiz_title?: string;
  score: number;
  total_marks: number;
  percentage: number;
  correct_answers: number;
  total_questions: number;
  progress_updated: boolean;
  notification_created: boolean;
}

// ===================================
// QUIZ ATTEMPT INTERFACES
// ===================================

export interface QuizAttemptAnswer {
  id: number;
  question: number;
  question_text: string;
  selected_option: number | null;
  selected_option_text: string | null;
  correct_option_text?: string | null;
  explanation?: string;
  is_correct: boolean;
}

export interface QuizAttempt {
  id: number;
  quiz: number;
  quiz_title: string;
  score: number;
  total_marks: number;
  submitted_at: string;
  answers: QuizAttemptAnswer[];
}

// ===================================
// API RESPONSE HELPER
// ===================================

interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

function extractList<T>(
  data: T[] | PaginatedResponse<T>
): T[] {
  if (Array.isArray(data)) {
    return data;
  }

  return data?.results ?? [];
}

// ===================================
// QUIZ CRUD APIs
// ===================================

export const getQuizzes = async (): Promise<Quiz[]> => {
  const response = await api.get("/quizzes/");
  return extractList<Quiz>(response.data);
};

export const createQuiz = async (
  data: QuizFormData
): Promise<Quiz> => {
  const response = await api.post("/quizzes/", data);
  return response.data;
};

export const updateQuiz = async ({
  id,
  data,
}: {
  id: number;
  data: QuizFormData;
}): Promise<Quiz> => {
  const response = await api.patch(`/quizzes/${id}/`, data);
  return response.data;
};

export const deleteQuiz = async (
  id: number
): Promise<void> => {
  await api.delete(`/quizzes/${id}/`);
};

export const getQuizDetails = async (
  id: number
): Promise<QuizDetails> => {
  const response = await api.get(`/quizzes/${id}/`);
  return response.data;
};

// ===================================
// QUESTION APIs
// ===================================

export const getQuestions = async (
  quizId: number
): Promise<QuizQuestion[]> => {
  const response = await api.get(
    `/quizzes/${quizId}/questions/`
  );

  return extractList<QuizQuestion>(response.data);
};

export const createQuestion = async ({
  quizId,
  data,
}: {
  quizId: number;
  data: QuestionFormData;
}): Promise<QuizQuestion> => {
  const response = await api.post(
    `/quizzes/${quizId}/questions/create/`,
    data
  );

  return response.data;
};

// ===================================
// QUIZ OPTION APIs
// ===================================

export const createQuizOption = async ({
  questionId,
  data,
}: {
  questionId: number;
  data: OptionFormData;
}) => {
  const response = await api.post(
    `/quizzes/questions/${questionId}/options/create/`,
    data
  );

  return response.data;
};

// ===================================
// AI QUIZ GENERATION APIs
// ===================================

/**
 * Generate AI questions from an uploaded document.
 * Returns a preview without saving the quiz.
 */
export const generateAIQuiz = async (
  data: AIQuizGenerateRequest
): Promise<AIQuizPreviewResponse> => {
  const response = await api.post(
    "/quizzes/generate-ai/",
    data
  );

  return response.data;
};

/**
 * Save approved AI-generated questions.
 */
export const saveAIQuiz = async (
  data: AIQuizSaveRequest
): Promise<AIQuizSaveResponse> => {
  const response = await api.post(
    "/quizzes/generate-ai/",
    data
  );

  return response.data;
};

// ===================================
// QUIZ SUBMISSION API
// ===================================

export const submitQuiz = async ({
  quizId,
  data,
}: {
  quizId: number;
  data: QuizSubmissionData;
}): Promise<QuizSubmissionResult> => {
  const response = await api.post(
    `/quizzes/${quizId}/submit/`,
    data
  );

  return response.data;
};

// ===================================
// QUIZ ATTEMPT APIs
// ===================================

export const getQuizAttempts = async (
  quizId?: number
): Promise<QuizAttempt[]> => {
  const response = await api.get(
    "/quizzes/attempts/",
    quizId
      ? { params: { quiz: quizId } }
      : undefined
  );

  return extractList<QuizAttempt>(response.data);
};

export const getQuizAttempt = async (
  id: number
): Promise<QuizAttempt> => {
  const response = await api.get(
    `/quizzes/attempts/${id}/`
  );

  return response.data;
};
