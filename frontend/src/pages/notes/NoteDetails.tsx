
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  FileText,
  Pencil,
  Save,
  X,
} from "lucide-react";

import {
  getNotes,
  updateNote,
  type Note,
  type NoteFormData,
} from "../../services/noteService";

export default function NoteDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState("");

  const {
    data: notes = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["notes"],
    queryFn: getNotes,
  });

  const note: Note | undefined = notes.find(
    (item) => item.id === Number(id)
  );

  const [form, setForm] = useState<NoteFormData>({
    title: "",
    content: "",
  });

  const updateMutation = useMutation({
    mutationFn: (data: NoteFormData) =>
      updateNote(Number(id), data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["notes"],
      });

      setIsEditing(false);
      setFormError("");
    },
    onError: () => {
      setFormError("Unable to update note. Please try again.");
    },
  });

  const startEditing = () => {
    if (!note) return;

    setForm({
      title: note.title,
      content: note.content,
    });

    setFormError("");
    setIsEditing(true);
  };

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    if (!form.title.trim() || !form.content.trim()) {
      setFormError("Both title and content are required.");
      return;
    }

    updateMutation.mutate({
      title: form.title.trim(),
      content: form.content.trim(),
    });
  };

  if (isLoading) {
    return (
      <div className="notes-page">
        <p className="notes-message">Loading note details...</p>
      </div>
    );
  }

  if (isError || !note) {
    return (
      <div className="notes-page">
        <button
          className="notes-cancel-button"
          onClick={() => navigate("/notes")}
        >
          <ArrowLeft size={17} /> Back to Notes
        </button>

        <div className="notes-empty">
          <FileText size={40} />
          <h2>Note not found</h2>
          <p>This note may have been deleted or is unavailable.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="notes-page note-details-page">
      <div className="note-details-header">
        <button
          className="notes-cancel-button"
          onClick={() => navigate("/notes")}
        >
          <ArrowLeft size={17} />
          Back to Notes
        </button>

        {!isEditing && (
          <button
            className="notes-primary-button"
            onClick={startEditing}
          >
            <Pencil size={17} />
            Edit Note
          </button>
        )}
      </div>

      <section className="note-details-card">
        {isEditing ? (
          <>
            <div className="note-form-heading">
              <h2>Edit Note</h2>

              <button
                type="button"
                className="note-close-button"
                onClick={() => setIsEditing(false)}
                aria-label="Cancel editing"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <label htmlFor="detail-note-title">Note Title</label>

              <input
                id="detail-note-title"
                value={form.title}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    title: event.target.value,
                  }))
                }
                maxLength={200}
                required
              />

              <label htmlFor="detail-note-content">Note Content</label>

              <textarea
                id="detail-note-content"
                value={form.content}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    content: event.target.value,
                  }))
                }
                rows={14}
                required
              />

              {formError && (
                <p className="notes-error">{formError}</p>
              )}

              <div className="note-form-actions">
                <button
                  type="button"
                  className="notes-cancel-button"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="notes-primary-button"
                  disabled={updateMutation.isPending}
                >
                  <Save size={17} />
                  {updateMutation.isPending
                    ? "Saving..."
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <div className="note-details-icon">
              <FileText size={26} />
            </div>

            <p className="eyebrow">MY LEARNING SPACE</p>

            <h1>{note.title}</h1>

            <div className="note-details-dates">
              <span>
                Created:{" "}
                {new Date(note.created_at).toLocaleDateString()}
              </span>

              <span>
                Updated:{" "}
                {new Date(note.updated_at).toLocaleDateString()}
              </span>
            </div>

            <div className="note-details-divider" />

            <div className="note-full-content">
              {note.content}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
