
import { useEffect, useRef, useState } from "react";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  Bot,
  Send,
  Plus,
  Trash2,
  MessageSquare,
  User,
  Loader2,
  Sparkles,
  GraduationCap,
  FileText,
  Image as ImageIcon,
  Download,
  X,
} from "lucide-react";

import {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  deleteConversation,
  generatePDF,
  generateImage,
} from "../../services/aiAssistantService";

import type {
  Conversation,
  ChatMessage,
  GeneratedArtifactResponse,
} from "../../services/aiAssistantService";

import "./AIAssistant.css";

// ==========================================
// ERROR HANDLER
// ==========================================

const getErrorMessage = (error: unknown): string => {
  const err = error as {
    response?: {
      data?: {
        error?: string;
        detail?: string;
        message?: string;
      };
    };
    message?: string;
  };

  return (
    err.response?.data?.error ||
    err.response?.data?.detail ||
    err.response?.data?.message ||
    err.message ||
    "Something went wrong. Please try again."
  );
};

// ==========================================
// COMPONENT
// ==========================================

const AIAssistant = () => {
  const queryClient = useQueryClient();

  const [selectedConversation, setSelectedConversation] =
    useState<number | null>(null);

  const [message, setMessage] = useState("");

  const [generatedArtifact, setGeneratedArtifact] =
    useState<GeneratedArtifactResponse | null>(null);

  const [artifactType, setArtifactType] =
    useState<"pdf" | "image" | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // ==========================================
  // FETCH CONVERSATIONS
  // ==========================================

  const {
    data: conversations = [],
    isLoading: conversationsLoading,
    isError: conversationsError,
  } = useQuery({
    queryKey: ["ai-conversations"],
    queryFn: getConversations,
  });

  // ==========================================
  // FETCH SELECTED CONVERSATION MESSAGES
  // ==========================================

  const {
    data: messages = [],
    isLoading: messagesLoading,
  } = useQuery({
    queryKey: ["ai-messages", selectedConversation],
    queryFn: () => getMessages(selectedConversation!),
    enabled: selectedConversation !== null,
  });

  // Select first conversation automatically
  useEffect(() => {
    if (
      selectedConversation === null &&
      conversations.length > 0
    ) {
      setSelectedConversation(conversations[0].id);
    }
  }, [conversations, selectedConversation]);

  // Scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, generatedArtifact]);

  // ==========================================
  // CREATE CONVERSATION
  // ==========================================

  const createMutation = useMutation({
    mutationFn: () => createConversation(),

    onSuccess: async (conversation) => {
      await queryClient.invalidateQueries({
        queryKey: ["ai-conversations"],
      });

      setSelectedConversation(conversation.id);
      setGeneratedArtifact(null);
      setArtifactType(null);
    },
  });

  // ==========================================
  // SEND CHAT MESSAGE
  // ==========================================

  const sendMutation = useMutation({
    mutationFn: ({
      conversationId,
      content,
    }: {
      conversationId: number;
      content: string;
    }) => sendMessage(conversationId, content),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [
            "ai-messages",
            variables.conversationId,
          ],
        }),

        queryClient.invalidateQueries({
          queryKey: ["ai-conversations"],
        }),
      ]);
    },
  });

  // ==========================================
  // GENERATE PDF
  // ==========================================

  const pdfMutation = useMutation({
    mutationFn: generatePDF,

    onSuccess: (data) => {
      setGeneratedArtifact(data);
      setArtifactType("pdf");
    },
  });

  // ==========================================
  // GENERATE IMAGE
  // ==========================================

  const imageMutation = useMutation({
    mutationFn: generateImage,

    onSuccess: (data) => {
      setGeneratedArtifact(data);
      setArtifactType("image");
    },
  });

  // ==========================================
  // DELETE CONVERSATION
  // ==========================================

  const deleteMutation = useMutation({
    mutationFn: deleteConversation,

    onSuccess: async (_, deletedId) => {
      await queryClient.invalidateQueries({
        queryKey: ["ai-conversations"],
      });

      queryClient.removeQueries({
        queryKey: ["ai-messages", deletedId],
      });

      if (selectedConversation === deletedId) {
        setSelectedConversation(null);
      }
    },
  });

  // ==========================================
  // HANDLERS
  // ==========================================

  // New conversation
  const handleNewConversation = () => {
    if (createMutation.isPending) return;

    createMutation.mutate();
  };

  // Normal chat message
  const handleSendMessage = () => {
    const content = message.trim();

    if (
      !content ||
      selectedConversation === null ||
      sendMutation.isPending ||
      pdfMutation.isPending ||
      imageMutation.isPending
    ) {
      return;
    }

    sendMutation.mutate({
      conversationId: selectedConversation,
      content,
    });

    setMessage("");
    setGeneratedArtifact(null);
    setArtifactType(null);
  };

  // Generate PDF
  const handleGeneratePDF = () => {
    const prompt = message.trim();

    if (
      !prompt ||
      pdfMutation.isPending ||
      imageMutation.isPending ||
      sendMutation.isPending
    ) {
      return;
    }

    setGeneratedArtifact(null);
    setArtifactType("pdf");

    pdfMutation.mutate(prompt);
  };

  // Generate Image
  const handleGenerateImage = () => {
    const prompt = message.trim();

    if (
      !prompt ||
      imageMutation.isPending ||
      pdfMutation.isPending ||
      sendMutation.isPending
    ) {
      return;
    }

    setGeneratedArtifact(null);
    setArtifactType("image");

    imageMutation.mutate(prompt);
  };

  // Enter to send, Shift + Enter for new line
  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  // Delete conversation
  const handleDeleteConversation = (
    event: React.MouseEvent<HTMLButtonElement>,
    conversationId: number
  ) => {
    event.stopPropagation();

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (confirmed) {
      deleteMutation.mutate(conversationId);
    }
  };

  // Select conversation
  const handleSelectConversation = (id: number) => {
    setSelectedConversation(id);
    setGeneratedArtifact(null);
    setArtifactType(null);
  };

  // ==========================================
  // DERIVED VALUES
  // ==========================================

  const selectedChat = conversations.find(
    (conversation) =>
      conversation.id === selectedConversation
  );

  const isGenerating =
    pdfMutation.isPending ||
    imageMutation.isPending;

  const isBusy =
    sendMutation.isPending ||
    createMutation.isPending ||
    isGenerating;

  const generationError =
    pdfMutation.isError
      ? getErrorMessage(pdfMutation.error)
      : imageMutation.isError
        ? getErrorMessage(imageMutation.error)
        : null;

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="ai-page">

      {/* =====================================
          SIDEBAR
      ===================================== */}

      <aside className="ai-sidebar">

        <div className="ai-sidebar-header">

          <div className="ai-brand">

            <div className="ai-brand-icon">
              <GraduationCap size={24} />
            </div>

            <div>
              <h2>StudyMate AI</h2>
              <span>Your study companion</span>
            </div>

          </div>

          <button
            className="ai-new-chat"
            onClick={handleNewConversation}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? (
              <Loader2
                size={17}
                className="ai-spin"
              />
            ) : (
              <Plus size={17} />
            )}

            New Chat
          </button>

        </div>

        {/* Conversation history */}

        <div className="ai-history">

          <h4>RECENT CONVERSATIONS</h4>

          {conversationsLoading && (
            <p className="ai-muted">
              Loading conversations...
            </p>
          )}

          {conversationsError && (
            <p className="ai-error">
              Could not load conversations.
            </p>
          )}

          {!conversationsLoading &&
            conversations.length === 0 && (
              <p className="ai-muted">
                No conversations yet. Start a new chat!
              </p>
            )}

          {conversations.map((conversation: Conversation) => (
            <div
              key={conversation.id}
              className={`ai-history-item ${
                selectedConversation === conversation.id
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                handleSelectConversation(conversation.id)
              }
            >

              <MessageSquare size={17} />

              <span title={conversation.title}>
                {conversation.title}
              </span>

              <button
                className="ai-delete-button"
                onClick={(event) =>
                  handleDeleteConversation(
                    event,
                    conversation.id
                  )
                }
                disabled={deleteMutation.isPending}
                title="Delete conversation"
              >
                <Trash2 size={15} />
              </button>

            </div>
          ))}

        </div>

        <div className="ai-sidebar-footer">
          <Sparkles size={16} />
          <span>Powered by Gemini</span>
        </div>

      </aside>

      {/* =====================================
          MAIN CHAT
      ===================================== */}

      <main className="ai-main">

        {/* Topbar */}

        <header className="ai-topbar">

          <div>
            <h3>
              {selectedChat?.title || "AI Assistant"}
            </h3>

            <span>
              <span className="ai-status-dot"></span>
              Your personal learning assistant
            </span>
          </div>

        </header>

        {/* =====================================
            CHAT AREA
        ===================================== */}

        <div className="ai-chat-area">

          {/* Welcome screen */}

          {selectedConversation === null && (
            <div className="ai-welcome">

              <div className="ai-welcome-icon">
                <Bot size={38} />
              </div>

              <h1>
                How can I help you study today?
              </h1>

              <p>
                Ask questions, understand difficult topics,
                prepare for exams, or generate study materials.
              </p>

              <button
                onClick={handleNewConversation}
                disabled={createMutation.isPending}
              >
                <Plus size={18} />
                Start a conversation
              </button>

            </div>
          )}

          {/* Messages */}

          {selectedConversation !== null && (
            <div className="ai-messages">

              {messagesLoading && (
                <div className="ai-loading">
                  <Loader2
                    className="ai-spin"
                    size={22}
                  />
                  Loading messages...
                </div>
              )}

              {!messagesLoading &&
                messages.length === 0 && (
                  <div className="ai-welcome ai-welcome-small">

                    <div className="ai-welcome-icon">
                      <Bot size={34} />
                    </div>

                    <h1>
                      Start learning with StudyMate AI
                    </h1>

                    <p>
                      Ask me anything about your studies.
                      I'm here to help!
                    </p>

                  </div>
                )}

              {messages.map((chat: ChatMessage) => (
                <div
                  key={chat.id}
                  className={`ai-message-row ${
                    chat.role === "user"
                      ? "user-message"
                      : "assistant-message"
                  }`}
                >

                  <div className="ai-avatar">
                    {chat.role === "user" ? (
                      <User size={19} />
                    ) : (
                      <Bot size={20} />
                    )}
                  </div>

                  <div className="ai-message-content">

                    <span className="ai-message-author">
                      {chat.role === "user"
                        ? "You"
                        : "StudyMate AI"}
                    </span>

                    <div className="ai-message-bubble">
                      {chat.content}
                    </div>

                  </div>

                </div>
              ))}

              {/* Typing indicator */}

              {sendMutation.isPending && (
                <div className="ai-message-row assistant-message">

                  <div className="ai-avatar">
                    <Bot size={20} />
                  </div>

                  <div className="ai-message-content">

                    <span className="ai-message-author">
                      StudyMate AI
                    </span>

                    <div className="ai-typing">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>

                  </div>

                </div>
              )}

              {sendMutation.isError && (
                <div className="ai-error-box">
                  {getErrorMessage(sendMutation.error)}
                </div>
              )}

              <div ref={messagesEndRef} />

            </div>
          )}

          {/* =====================================
              GENERATION RESULT
          ===================================== */}

          {generatedArtifact && artifactType && (
            <div className="ai-generated-result">

              <div className="ai-artifact-header">

                {artifactType === "pdf" ? (
                  <FileText size={22} />
                ) : (
                  <ImageIcon size={22} />
                )}

                <strong>
                  {generatedArtifact.title}
                </strong>

                <button
                  type="button"
                  className="ai-artifact-close"
                  onClick={() => {
                    setGeneratedArtifact(null);
                    setArtifactType(null);
                  }}
                  title="Close result"
                >
                  <X size={17} />
                </button>

              </div>

              {/* Image preview */}

              {artifactType === "image" && (
                <img
                  src={generatedArtifact.file_url}
                  alt={generatedArtifact.title}
                />
              )}

              {/* PDF preview link / Image open link */}

              <a
                href={generatedArtifact.file_url}
                target="_blank"
                rel="noopener noreferrer"
                download={
                  artifactType === "pdf"
                    ? "studymate-study-material.pdf"
                    : undefined
                }
              >
                <Download size={17} />

                {artifactType === "pdf"
                  ? "View / Download PDF"
                  : "Open Generated Image"}
              </a>

            </div>
          )}

          <div ref={messagesEndRef} />

        </div>

        {/* =====================================
            INPUT SECTION
        ===================================== */}

        <div className="ai-input-section">

          <div className="ai-input-box">

            <textarea
              value={message}
              onChange={(event) =>
                setMessage(event.target.value)
              }
              onKeyDown={handleKeyDown}
              placeholder="Ask StudyMate AI anything..."
              rows={2}
              maxLength={10000}
              disabled={isBusy}
            />

            <button
              className="ai-send-button"
              onClick={handleSendMessage}
              disabled={
                !message.trim() ||
                selectedConversation === null ||
                isBusy
              }
              title="Send message"
            >
              {sendMutation.isPending ? (
                <Loader2
                  size={19}
                  className="ai-spin"
                />
              ) : (
                <Send size={19} />
              )}
            </button>

          </div>

          {/* PDF and image generation buttons */}

          <div className="ai-generation-actions">

            <button
              type="button"
              onClick={handleGeneratePDF}
              disabled={
                !message.trim() ||
                isBusy
              }
            >
              {pdfMutation.isPending ? (
                <Loader2
                  size={16}
                  className="ai-spin"
                />
              ) : (
                <FileText size={16} />
              )}

              Generate PDF
            </button>

            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={
                !message.trim() ||
                isBusy
              }
            >
              {imageMutation.isPending ? (
                <Loader2
                  size={16}
                  className="ai-spin"
                />
              ) : (
                <ImageIcon size={16} />
              )}

              Generate Image
            </button>

          </div>

          {/* Generation loading */}

          {isGenerating && (
            <div className="ai-generation-loading">

              <Loader2
                size={17}
                className="ai-spin"
              />

              {pdfMutation.isPending
                ? "Creating your PDF..."
                : "Generating your image..."}

            </div>
          )}

          {/* Generation error */}

          {generationError && (
            <div className="ai-error-box">
              {generationError}
            </div>
          )}

          {/* Other errors */}

          {createMutation.isError && (
            <div className="ai-error-box">
              {getErrorMessage(createMutation.error)}
            </div>
          )}

          {deleteMutation.isError && (
            <div className="ai-error-box">
              {getErrorMessage(deleteMutation.error)}
            </div>
          )}

          <p className="ai-input-hint">
            Press Enter to send · Shift + Enter for a new line
          </p>

        </div>

      </main>

    </div>
  );
};

export default AIAssistant;
