
import { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import NoteDetails from "./pages/notes/NoteDetails";

import type { ReactNode } from "react";

import Quizzes from "./pages/quizzes/Quizzes";
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";

import Dashboard from "./pages/dashboard/Dashboard";
import Notes from "./pages/notes/Notes";
import Flashcards from "./pages/flashcards/Flashcards";
import Documents from "./pages/documents/Documents";
import AIAssistant from "./pages/ai-assistant/AIAssistant";
import StudyPlanner from "./pages/study-planner/StudyPlanner";
import Progress from "./pages/progress/Progress";
import Settings from "./pages/settings/Settings";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";

import "./App.css";

// Reusable layout for authenticated pages
interface DashboardLayoutProps {
  children: ReactNode;
}

function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="app-container">
      <Sidebar />

      <main className="main-content">
        <Topbar />

        <div className="page-content">
          {children}
        </div>
      </main>
    </div>
  );
}

function App() {

  // Restore saved theme when application starts
  useEffect(() => {
    const savedTheme =
      localStorage.getItem("studymate-theme") || "light";

    document.documentElement.setAttribute(
      "data-theme",
      savedTheme
    );
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* Public pages */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected pages */}
          <Route element={<ProtectedRoute />}>

            <Route
              path="/dashboard"
              element={
                <DashboardLayout>
                  <Dashboard />
                </DashboardLayout>
              }
            />

            <Route
              path="/notes"
              element={
                <DashboardLayout>
                  <Notes />
                </DashboardLayout>
              }
            />
            <Route
              path="/notes/:id"
              element={
                <DashboardLayout>
                  <NoteDetails />
                </DashboardLayout>
              }
            />
            <Route
              path="/flashcards"
              element={
                <DashboardLayout>
                  <Flashcards />
                </DashboardLayout>
              }
            />

            <Route
              path="/quizzes"
              element={
                <DashboardLayout>
                  <Quizzes />
                </DashboardLayout>
              }
            />

            <Route
              path="/documents"
              element={
                <DashboardLayout>
                  <Documents />
                </DashboardLayout>
              }
            />

            <Route
              path="/ai-assistant"
              element={
                <DashboardLayout>
                  <AIAssistant />
                </DashboardLayout>
              }
            />

            <Route
              path="/study-planner"
              element={
                <DashboardLayout>
                  <StudyPlanner />
                </DashboardLayout>
              }
            />

            <Route
              path="/progress"
              element={
                <DashboardLayout>
                  <Progress />
                </DashboardLayout>
              }
            />

            <Route
              path="/settings"
              element={
                <DashboardLayout>
                  <Settings />
                </DashboardLayout>
              }
            />

          </Route>

          {/* Default navigation */}
          <Route
            path="/"
            element={<Navigate to="/dashboard" replace />}
          />

          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

