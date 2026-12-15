
import { useState, type FormEvent } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  Plus,
  Trash2,
  ArrowLeft,
  Trophy,
  Sparkles,
  RefreshCw,
} from "lucide-react";

import {
  getQuizzes,
  createQuiz,
  deleteQuiz,
  getQuizDetails,
  createQuestion,
  createQuizOption,
  submitQuiz,
  getQuizAttempts,
  generateAIQuiz,
  saveAIQuiz,
  type Quiz,
  type QuizSubmissionResult,
  type AIQuizQuestion,
  type QuizDifficulty,
} from "../../services/quizService";

import {
  getDocuments,
  uploadDocument,
} from "../../services/documentService";

import "./Quizzes.css";

type SelectedAnswers = Record<number, number | null>;

export default function Quizzes() {
  const queryClient = useQueryClient();

  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);

  const [mode, setMode] = useState<
    "manage" | "take" | "result" | "history"
  >("manage");

  const [showQuizForm, setShowQuizForm] = useState(false);

  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");

  const [questionText, setQuestionText] = useState("");
  const [questionMarks, setQuestionMarks] = useState(1);

  const [optionTexts, setOptionTexts] = useState([
    "",
    "",
    "",
    "",
  ]);

  const [correctOption, setCorrectOption] = useState(0);

  const [selectedAnswers, setSelectedAnswers] =
    useState<SelectedAnswers>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] =
    useState(0);
  const [result, setResult] =
    useState<QuizSubmissionResult | null>(null);

  const [errorMessage, setErrorMessage] = useState("");

  // ===================================
  // AI QUIZ STATES
  // ===================================

  const [showAIQuizForm, setShowAIQuizForm] = useState(false);

  const [selectedDocumentId, setSelectedDocumentId] =
    useState<number | "">("");

  const [aiQuestionCount, setAIQuestionCount] = useState(5);

  const [aiDifficulty, setAIDifficulty] =
    useState<QuizDifficulty>("medium");

  const [aiPreview, setAIPreview] =
    useState<AIQuizQuestion[] | null>(null);

  // Document upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // ===================================
  // QUIZ QUERIES
  // ===================================

  const {
    data: quizzes = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["quizzes"],
    queryFn: getQuizzes,
  });

  const {
    data: quizDetails,
    isLoading: detailsLoading,
    refetch: refreshDetails,
  } = useQuery({
    queryKey: ["quiz-details", selectedQuiz?.id],
    queryFn: () => getQuizDetails(selectedQuiz!.id),
    enabled: !!selectedQuiz,
  });

  const { data: attempts = [], isLoading: attemptsLoading } = useQuery({
    queryKey: ["quiz-attempts", selectedQuiz?.id],
    queryFn: () => getQuizAttempts(selectedQuiz?.id),
    enabled: !!selectedQuiz && mode === "history",
  });

  // ===================================
  // DOCUMENT QUERY
  // ===================================

  const {
    data: documents = [],
    isLoading: documentsLoading,
    isError: documentsError,
  } = useQuery({
    queryKey: ["documents"],
    queryFn: getDocuments,
    enabled: showAIQuizForm,
  });

  // FIX: The documents list API does not return extracted_text.
  // Check the completed status only.
  const completedDocuments = documents.filter(
    (document) => document.status === "completed"
  );

  // ===================================
  // CREATE QUIZ MUTATION
  // ===================================

  const quizMutation = useMutation({
    mutationFn: createQuiz,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["quizzes"],
      });

      setQuizTitle("");
      setQuizDescription("");
      setShowQuizForm(false);
      setErrorMessage("");
    },

    onError: () => {
      setErrorMessage("Unable to create quiz.");
    },
  });

  // ===================================
  // DELETE QUIZ MUTATION
  // ===================================

  const deleteMutation = useMutation({
    mutationFn: deleteQuiz,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["quizzes"],
      });

      setSelectedQuiz(null);
    },

    onError: () => {
      setErrorMessage("Unable to delete quiz.");
    },
  });

  // ===================================
  // CREATE QUESTION MUTATION
  // ===================================

  const questionMutation = useMutation({
    mutationFn: createQuestion,

    onSuccess: async (question) => {
      try {
        const optionRequests = optionTexts
          .map((text, index) => ({
            text: text.trim(),
            index,
          }))
          .filter((option) => option.text)
          .map((option) =>
            createQuizOption({
              questionId: question.id,
              data: {
                option_text: option.text,
                is_correct: option.index === correctOption,
              },
            })
          );

        await Promise.all(optionRequests);

        setQuestionText("");
        setQuestionMarks(1);
        setOptionTexts(["", "", "", ""]);
        setCorrectOption(0);
        setErrorMessage("");

        await refreshDetails();
      } catch {
        setErrorMessage(
          "The question was created, but one or more options could not be saved. Please check the quiz."
        );

        await refreshDetails();
      }
    },

    onError: () => {
      setErrorMessage("Unable to create question.");
    },
  });

  // ===================================
  // SUBMIT QUIZ MUTATION
  // ===================================

  const submissionMutation = useMutation({
    mutationFn: submitQuiz,

    onSuccess: (data) => {
      setResult(data);
      setMode("result");

      queryClient.invalidateQueries({
        queryKey: ["quiz-attempts"],
      });

      queryClient.invalidateQueries({
        queryKey: ["progress-summary"],
      });
    },

    onError: () => {
      setErrorMessage("Unable to submit quiz.");
    },
  });

  // ===================================
  // AI GENERATE MUTATION
  // ===================================

  const generateAIMutation = useMutation({
    mutationFn: generateAIQuiz,

    onSuccess: (data) => {
      setAIPreview(data.questions);
      setErrorMessage("");
    },

    onError: (error: any) => {
      console.error("AI quiz generation error:", error);

      setErrorMessage(
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Unable to generate AI questions. Please try again."
      );
    },
  });

  // ===================================
  // AI SAVE MUTATION
  // ===================================

  const saveAIMutation = useMutation({
    mutationFn: saveAIQuiz,

    onSuccess: async (data) => {
      await queryClient.invalidateQueries({
        queryKey: ["quizzes"],
      });

      setShowAIQuizForm(false);
      setAIPreview(null);
      setSelectedDocumentId("");
      setAIQuestionCount(5);
      setAIDifficulty("medium");
      setUploadFile(null);
      setErrorMessage("");

      const savedQuiz: Quiz = {
        id: data.quiz_id,
        user: "",
        title: data.title,
        description: "",
        creation_type: "ai",
        source_document: data.source_document,
        difficulty: data.difficulty,
        question_count: data.question_count,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setSelectedQuiz(null);
      setMode("manage");

      queryClient.invalidateQueries({
        queryKey: ["quiz-details", data.quiz_id],
      });
    },

    onError: (error: any) => {
      console.error("AI quiz save error:", error);

      setErrorMessage(
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Unable to save the AI-generated quiz."
      );
    },
  });

  // ===================================
  // DOCUMENT UPLOAD MUTATION
  // ===================================

  const uploadDocumentMutation = useMutation({
    mutationFn: uploadDocument,

    onSuccess: async (document) => {
      await queryClient.invalidateQueries({
        queryKey: ["documents"],
      });

      setUploadFile(null);

      if (document.status === "completed") {
        setSelectedDocumentId(document.id);
        setErrorMessage("");
      } else {
        setErrorMessage(
          "Document uploaded, but processing is not completed yet. Please refresh the document list."
        );
      }
    },

    onError: (error: any) => {
      console.error("Document upload error:", error);

      setErrorMessage(
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Unable to upload document. Please try again."
      );
    },
  });

  // ===================================
  // MANUAL QUIZ HANDLERS
  // ===================================

  const handleQuizSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErrorMessage("");

    quizMutation.mutate({
      title: quizTitle,
      description: quizDescription,
    });
  };

  const handleQuestionSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedQuiz) return;

    if (
      optionTexts.filter((option) => option.trim()).length < 2
    ) {
      setErrorMessage("Please enter at least two options.");
      return;
    }

    if (!optionTexts[correctOption]?.trim()) {
      setErrorMessage(
        "Please enter text for the correct option."
      );
      return;
    }

    setErrorMessage("");

    questionMutation.mutate({
      quizId: selectedQuiz.id,
      data: {
        question_text: questionText,
        marks: questionMarks,
      },
    });
  };

  // ===================================
  // AI QUIZ GENERATION HANDLERS
  // ===================================

  const handleGenerateAIQuiz = (
    event?: FormEvent<HTMLFormElement>
  ) => {
    event?.preventDefault();

    if (!selectedDocumentId) {
      setErrorMessage("Please select a study document.");
      return;
    }

    setAIPreview(null);
    setErrorMessage("");

    generateAIMutation.mutate({
      document_id: selectedDocumentId,
      question_count: aiQuestionCount,
      difficulty: aiDifficulty,
      action: "preview",
    });
  };

  // ===================================
  // SAVE APPROVED AI QUIZ
  // ===================================

  const handleSaveAIQuiz = () => {
    if (!selectedDocumentId || !aiPreview?.length) {
      setErrorMessage("No approved questions available.");
      return;
    }

    // Check edited questions before saving
    const invalidQuestion = aiPreview.some(
      (question) =>
        !question.question_text.trim() ||
        question.options.length !== 4 ||
        question.options.some(
          (option) => !option.option_text.trim()
        ) ||
        question.options.filter(
          (option) => option.is_correct
        ).length !== 1
    );

    if (invalidQuestion) {
      setErrorMessage(
        "Please check all questions. Each needs question text, four options and exactly one correct answer."
      );
      return;
    }

    setErrorMessage("");

    saveAIMutation.mutate({
      document_id: selectedDocumentId,
      difficulty: aiDifficulty,
      action: "save",
      questions: aiPreview,
    });
  };

  // ===================================
  // EDIT AI QUESTION
  // ===================================

  const updateAIQuestion = (
    questionIndex: number,
    field: "question_text" | "explanation",
    value: string
  ) => {
    setAIPreview((previous) => {
      if (!previous) return previous;

      return previous.map((question, index) =>
        index === questionIndex
          ? { ...question, [field]: value }
          : question
      );
    });
  };

  // ===================================
  // EDIT AI OPTION
  // ===================================

  const updateAIOption = (
    questionIndex: number,
    optionIndex: number,
    value: string
  ) => {
    setAIPreview((previous) => {
      if (!previous) return previous;

      return previous.map((question, index) => {
        if (index !== questionIndex) return question;

        return {
          ...question,
          options: question.options.map((option, index) =>
            index === optionIndex
              ? { ...option, option_text: value }
              : option
          ),
        };
      });
    });
  };

  // ===================================
  // CHANGE CORRECT AI OPTION
  // ===================================

  const updateCorrectAIOption = (
    questionIndex: number,
    optionIndex: number
  ) => {
    setAIPreview((previous) => {
      if (!previous) return previous;

      return previous.map((question, index) => {
        if (index !== questionIndex) return question;

        return {
          ...question,
          options: question.options.map((option, index) => ({
            ...option,
            is_correct: index === optionIndex,
          })),
        };
      });
    });
  };

  // ===================================
  // OPEN AND CLOSE AI GENERATOR
  // ===================================

  const openAIGenerator = () => {
    setShowAIQuizForm(true);
    setShowQuizForm(false);
    setAIPreview(null);
    setErrorMessage("");
  };

  const closeAIGenerator = () => {
    setShowAIQuizForm(false);
    setAIPreview(null);
    setSelectedDocumentId("");
    setUploadFile(null);
    setErrorMessage("");
  };

  // ===================================
  // DOCUMENT UPLOAD HANDLER
  // ===================================

  const handleDocumentUpload = () => {
    if (!uploadFile) {
      setErrorMessage("Please choose a PDF or DOCX file.");
      return;
    }

    const allowedExtensions = /\.(pdf|docx)$/i;

    if (!allowedExtensions.test(uploadFile.name)) {
      setErrorMessage("Only PDF and DOCX files are supported.");
      return;
    }

    if (uploadFile.size > 10 * 1024 * 1024) {
      setErrorMessage("Maximum file size is 10 MB.");
      return;
    }

    setErrorMessage("");

    uploadDocumentMutation.mutate({
      file: uploadFile,
    });
  };

  // ===================================
  // QUIZ TAKING HANDLERS
  // ===================================



  const handleSubmitAnswers = () => {
    if (!selectedQuiz || !quizDetails) return;

    const answers = quizDetails.questions.map((question) => ({
      question: question.id,
      selected_option:
        selectedAnswers[question.id] ?? null,
    }));

    submissionMutation.mutate({
      quizId: selectedQuiz.id,
      data: { answers },
    });
  };

  // ===================================
  // OPEN SELECTED QUIZ
  // ===================================

const openQuiz = (quiz: Quiz) => {
  setSelectedQuiz(quiz);
  setMode("take");
  setSelectedAnswers({});
  setCurrentQuestionIndex(0);
  setResult(null);
  setErrorMessage("");
};

  // ===================================
  // BACK TO QUIZ LIST
  // ===================================

  const goBack = () => {
    setSelectedQuiz(null);
    setMode("manage");
    setResult(null);
    setErrorMessage("");
  };

  // ===================================
  // LOADING AND ERROR STATES
  // ===================================

  if (isLoading) {
    return (
      <div className="quiz-message">
        Loading quizzes...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="quiz-message quiz-error">
        Unable to load quizzes.
      </div>
    );
  }

  // ===================================
  // MAIN PAGE UI
  // ===================================

  return (
    <div className="quizzes-page">

      {/* Header */}

      <div className="quizzes-header">

        <div>
          <h1>My Quizzes</h1>

          <p>
            Create quizzes, test your knowledge and track your scores.
          </p>
        </div>

        {!selectedQuiz && (
          <div className="quiz-detail-actions">

            <button
              className="quiz-secondary-button"
              onClick={openAIGenerator}
            >
              <Sparkles size={18} />
              Generate with AI
            </button>

            <button
              className="quiz-primary-button"
              onClick={() => {
                setShowQuizForm(true);
                setShowAIQuizForm(false);
              }}
            >
              <Plus size={18} />
              Create Quiz
            </button>

          </div>
        )}

      </div>

      {/* Error Message */}

      {errorMessage && (
        <div className="quiz-error-box">
          {errorMessage}
        </div>
      )}

      {/* ===================================
          AI QUIZ GENERATOR
      =================================== */}

      {!selectedQuiz && showAIQuizForm && (
        <div className="quiz-form ai-quiz-generator">

          <h2>
            <Sparkles size={22} />
            Generate Quiz with AI
          </h2>

          <p>
            Upload your study material or select an
            already uploaded document.
          </p>

          {/* AI GENERATION FORM */}

          {!aiPreview && (
            <form onSubmit={handleGenerateAIQuiz}>

              {/* Upload New Study Document */}

              <div className="ai-document-upload">

                <label>
                  Upload New Study Material
                </label>

                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={(event) => {
                    setUploadFile(
                      event.target.files?.[0] || null
                    );
                    setErrorMessage("");
                  }}
                />

                {uploadFile && (
                  <p className="ai-upload-file-name">
                    Selected: {uploadFile.name}
                  </p>
                )}

                <button
                  type="button"
                  className="quiz-secondary-button"
                  onClick={handleDocumentUpload}
                  disabled={
                    !uploadFile ||
                    uploadDocumentMutation.isPending
                  }
                >
                  {uploadDocumentMutation.isPending
                    ? "Uploading and processing..."
                    : "Upload Document"}
                </button>

                <p>
                  Upload a PDF or DOCX, or select an existing document below.
                </p>

              </div>

              {/* Document Dropdown */}

              <label>Choose Study Document</label>

              {documentsLoading ? (
                <p>Loading your documents...</p>
              ) : documentsError ? (
                <p className="quiz-error">
                  Unable to load documents.
                </p>
              ) : completedDocuments.length === 0 ? (
                <p>
                  No processed documents found.
                  Please upload a PDF or DOCX document first.
                </p>
              ) : (
                <select
                  value={selectedDocumentId}
                  onChange={(event) =>
                    setSelectedDocumentId(
                      event.target.value
                        ? Number(event.target.value)
                        : ""
                    )
                  }
                  required
                >
                  <option value="">
                    Select a document
                  </option>

                  {completedDocuments.map((document) => (
                    <option
                      key={document.id}
                      value={document.id}
                    >
                      {document.title} (
                      {document.file_type.toUpperCase()})
                    </option>
                  ))}

                </select>
              )}

              {/* Question Count */}

              <label>Number of Questions</label>

              <select
                value={aiQuestionCount}
                onChange={(event) =>
                  setAIQuestionCount(
                    Number(event.target.value)
                  )
                }
              >
                <option value={5}>5 Questions</option>
                <option value={10}>10 Questions</option>
                <option value={15}>15 Questions</option>
                <option value={20}>20 Questions</option>
              </select>

              {/* Difficulty */}

              <label>Difficulty</label>

              <select
                value={aiDifficulty}
                onChange={(event) =>
                  setAIDifficulty(
                    event.target.value as QuizDifficulty
                  )
                }
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>

              {/* Buttons */}

              <div className="quiz-form-actions">

                <button
                  type="submit"
                  className="quiz-primary-button"
                  disabled={
                    generateAIMutation.isPending ||
                    documentsLoading ||
                    completedDocuments.length === 0
                  }
                >
                  <Sparkles size={17} />

                  {generateAIMutation.isPending
                    ? "Generating Questions..."
                    : "Generate Questions"}
                </button>

                <button
                  type="button"
                  className="quiz-secondary-button"
                  onClick={closeAIGenerator}
                >
                  Cancel
                </button>

              </div>

            </form>
          )}

          {/* AI GENERATED QUESTIONS PREVIEW */}
          {aiPreview && (
            <div className="ai-preview-section">
              <div className="ai-preview-header">
                <div>
                  <h2>Review Generated Questions</h2>
                  <p>
                    Check the questions and answers before saving your quiz.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateAIQuiz()}
                  disabled={generateAIMutation.isPending}
                >
                  <RefreshCw size={16} />
                  Regenerate
                </button>
              </div>

              {aiPreview.map((question, questionIndex) => (
                <div
                  className="ai-preview-question"
                  key={questionIndex}
                >
                  <h3>Question {questionIndex + 1}</h3>

                  <label>Question</label>
                  <textarea
                    value={question.question_text}
                    onChange={(e) =>
                      updateAIQuestion(
                        questionIndex,
                        "question_text",
                        e.target.value
                      )
                    }
                  />

                  <label>Options</label>

                  {question.options.map((option, optionIndex) => (
                    <div
                      className="quiz-option-editor"
                      key={optionIndex}
                    >
                       <input
                          type="radio"
                          name={`correct-${questionIndex}`}
                          checked={option.is_correct}
                          readOnly
                          disabled
                        />

                      <input
                        type="text"
                        value={option.option_text}
                        onChange={(e) =>
                          updateAIOption(
                            questionIndex,
                            optionIndex,
                            e.target.value
                          )
                        }
                        placeholder={`Option ${optionIndex + 1}`}
                      />

                      {option.is_correct && (
                        <span>Correct answer</span>
                      )}
                    </div>
                  ))}

                  <label>Explanation</label>
                  <textarea
                    value={question.explanation || ""}
                    onChange={(e) =>
                      updateAIQuestion(
                        questionIndex,
                        "explanation",
                        e.target.value
                      )
                    }
                    placeholder="Enter explanation"
                  />
                </div>
              ))}

              <div className="quiz-form-actions">
                <button
                  type="button"
                  onClick={handleSaveAIQuiz}
                  disabled={saveAIMutation.isPending}
                >
                    {saveAIMutation.isPending
                        ? "Saving..."
                        : "Save Quiz"}
                </button>

                 {mode !== "result" && (
                    <button
                      type="button"
                      onClick={goBack}
                      className="back-button"
                    >
                      <ArrowLeft size={16} />
                      Back to Quizzes
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MANUAL QUIZ CREATION */}
      {!selectedQuiz && showQuizForm && (
        <div className="quiz-form">
          <h2>Create New Quiz</h2>

          <form onSubmit={handleQuizSubmit}>
            <input
              type="text"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder="Quiz title"
              required
            />

            <textarea
              value={quizDescription}
              onChange={(e) => setQuizDescription(e.target.value)}
              placeholder="Quiz description"
            />

            <div className="quiz-form-actions">
              <button
                type="submit"
                disabled={quizMutation.isPending}
              >
                {quizMutation.isPending
                  ? "Creating..."
                  : "Create Quiz"}
              </button>

              <button
                type="button"
                onClick={() => setShowQuizForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QUIZ LIST */}
      {!selectedQuiz && (
        <div className="quiz-list">
          {isLoading ? (
            <p>Loading quizzes...</p>
          ) : quizzes.length === 0 ? (
            <p>No quizzes available. Create your first quiz!</p>
          ) : (
            quizzes.map((quiz: Quiz) => (
              <div className="quiz-card" key={quiz.id}>
                <div>
                  <h3>{quiz.title}</h3>
                  <p>{quiz.description}</p>

                  {quiz.creation_type === "ai" && (
                    <span className="ai-quiz-label">
                      <Sparkles size={14} />
                      AI Generated
                    </span>
                  )}
                </div>

                <div className="quiz-card-actions">
                  <button
                      type="button"
                      onClick={() => openQuiz(quiz)}
                    >
                      Take Quiz
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(quiz.id)}
                    title="Delete quiz"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SELECTED QUIZ */}
      {selectedQuiz && (
        <div className="selected-quiz">
          <button
            type="button"
            onClick={goBack}
            className="back-button"
          >
            <ArrowLeft size={16} />
            Back to Quizzes
          </button>

          <div className="selected-quiz-header">
            <h2>{selectedQuiz.title}</h2>
            <p>{selectedQuiz.description}</p>
          </div>

          {detailsLoading ? (
            <p>Loading quiz questions...</p>
          ) : (
            <>
              {/* QUIZ MANAGEMENT */}
              {mode === "manage" && (
                <div className="quiz-management">
                  <h3>Manage Questions</h3>

                  <form onSubmit={handleQuestionSubmit}>
                    <textarea
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder="Enter your question"
                      required
                    />

                    <input
                      type="number"
                      value={questionMarks}
                      onChange={(e) =>
                        setQuestionMarks(Number(e.target.value))
                      }
                      min="1"
                      placeholder="Marks"
                    />

                    {optionTexts.map((option, index) => (
                      <div className="quiz-option-editor" key={index}>
                        <input
                          type="radio"
                          name="manual-correct-option"
                          checked={correctOption === index}
                          onChange={() => setCorrectOption(index)}
                        />

                        <input
                          type="text"
                          value={option}
                          onChange={(e) =>
                            setOptionTexts((previous) => previous.map((value, optionIndex) => optionIndex === index ? e.target.value : value))
                          }
                          placeholder={`Option ${index + 1}`}
                          required
                        />
                      </div>
                    ))}

                    <button
                      type="submit"
                      disabled={questionMutation.isPending}
                    >
                      Add Question
                    </button>
                  </form>

                  <h3>Existing Questions</h3>

                  {quizDetails?.questions?.map((question, index) => (
                    <div className="question-card" key={question.id}>
                      <h4>
                        {index + 1}. {question.question_text}
                      </h4>

                      {question.options?.map((option) => (
                        <p key={option.id}>
                          {option.option_text}
                        </p>
                      ))}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setMode("take")}
                  >
                    Take Quiz
                  </button>
                </div>
              )}

  
        {/* TAKE QUIZ - ONE QUESTION AT A TIME */}
        {mode === "take" && (
          <div className="take-quiz">

            {quizDetails?.questions?.length ? (
              <>
                {(() => {
                  const questions = quizDetails.questions;
                  const currentQuestion =
                    questions[currentQuestionIndex];

                  return (
                    <>
                      <div className="quiz-progress">
                        <h3>
                          Question {currentQuestionIndex + 1} of{" "}
                          {questions.length}
                        </h3>

                        <div className="quiz-progress-bar">
                          <div
                            className="quiz-progress-fill"
                            style={{
                              width: `${
                                ((currentQuestionIndex + 1) /
                                  questions.length) *
                                100
                              }%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="question-card">
                        <h4>{currentQuestion.question_text}</h4>

                        {currentQuestion.options?.map((option) => (
                          <label
                            className="quiz-answer-option"
                            key={option.id}
                          >
                            <input
                              type="radio"
                              name={`question-${currentQuestion.id}`}
                              checked={
                                selectedAnswers[currentQuestion.id] ===
                                option.id
                              }
                              onChange={() =>
                                setSelectedAnswers((previous) => ({
                                  ...previous,
                                  [currentQuestion.id]: option.id,
                                }))
                              }
                            />

                            <span>{option.option_text}</span>
                          </label>
                        ))}
                      </div>

                      <div className="quiz-navigation">

                        <button
                          type="button"
                          onClick={() =>
                            setCurrentQuestionIndex((previous) =>
                              Math.max(0, previous - 1)
                            )
                          }
                          disabled={currentQuestionIndex === 0}
                        >
                          Previous
                        </button>

                        {currentQuestionIndex < questions.length - 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCurrentQuestionIndex((previous) =>
                                Math.min(
                                  questions.length - 1,
                                  previous + 1
                                )
                              )
                            }
                          >
                            Next
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleSubmitAnswers}
                            disabled={submissionMutation.isPending}
                          >
                            {submissionMutation.isPending
                              ? "Submitting..."
                              : "Submit Quiz"}
                          </button>
                        )}

                      </div>

                      <p>
                        Answered:{" "}
                        {Object.values(selectedAnswers).filter(
                          (answer) => answer !== null
                        ).length}{" "}
                        / {questions.length}
                      </p>
                    </>
                  );
                })()}
              </>
            ) : (
              <p>No questions available in this quiz.</p>
            )}

          </div>
        )}

              
        {/* QUIZ RESULT */}
        {mode === "result" && result && (
          <div className="congratulations-overlay">
            <div className="congratulations-popup">
              <Trophy size={45} className="congratulations-trophy" />

              <h2>Congratulations!</h2>

              <p className="congratulations-message">
                You have successfully completed your quiz!
              </p>

              <div className="congratulations-score">
                {result.percentage}%
              </div>

              <h3>
                Score: {result.score} / {result.total_marks}
              </h3>

              <p>
                Correct answers: {result.correct_answers} /{" "}
                {result.total_questions}
              </p>

              <button type="button" onClick={goBack}>
                Back to Quizzes
              </button>
            </div>
          </div>
        )}

            
{/* QUIZ ATTEMPT HISTORY */}
{mode === "history" && (
  <div className="quiz-history">
    <h3>Attempt History</h3>

    {attemptsLoading ? (
      <p>Loading attempts...</p>
    ) : attempts.length === 0 ? (
      <p>No attempts found.</p>
    ) : (
      attempts.map((attempt) => (
        <div className="attempt-card" key={attempt.id}>
          <p>
            <strong>Quiz:</strong> {attempt.quiz_title}
          </p>

          <p>
            <strong>Score:</strong>{" "}
            {attempt.score} / {attempt.total_marks}
          </p>

          <p>
            <strong>Submitted:</strong>{" "}
            {attempt.submitted_at
              ? new Date(attempt.submitted_at).toLocaleString()
              : "Date unavailable"}
          </p>
        </div>
      ))
    )}
  </div>
)}

            </>
          )}
        </div>
      )}
    </div>
  );
}

