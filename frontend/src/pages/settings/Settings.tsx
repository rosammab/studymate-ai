
import { useEffect, useState } from "react";
import {
  UserRound,
  Lock,
  Bell,
  Palette,
  ShieldCheck,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

type Theme = "light" | "dark";

export default function Settings() {
  const { user } = useAuth();

  const [notificationsEnabled, setNotificationsEnabled] =
    useState(true);

  const [appearance, setAppearance] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem("studymate-theme");

    return savedTheme === "dark" ? "dark" : "light";
  });

  // Apply theme and save it whenever the selection changes
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      appearance
    );

    localStorage.setItem("studymate-theme", appearance);
  }, [appearance]);

  return (
    <div className="dashboard-page settings-page">

      {/* Page heading */}
      <div className="welcome-section">
        <div>
          <p className="eyebrow">ACCOUNT PREFERENCES</p>
          <h1>Settings</h1>
          <p className="welcome-text">
            Manage your account and application preferences.
          </p>
        </div>
      </div>

      {/* Profile settings */}
      <section className="content-card settings-card">
        <div className="settings-heading">
          <UserRound size={22} />
          <div>
            <h2>Profile Information</h2>
            <p>Your account details</p>
          </div>
        </div>

        <div className="settings-detail">
          <span>Username</span>
          <strong>{user?.username || "Student"}</strong>
        </div>

        <div className="settings-detail">
          <span>Email</span>
          <strong>{user?.email || "Not available"}</strong>
        </div>
      </section>

      {/* Account security */}
      <section className="content-card settings-card">
        <div className="settings-heading">
          <Lock size={22} />
          <div>
            <h2>Account Security</h2>
            <p>Keep your account secure</p>
          </div>
        </div>

        <div className="settings-detail">
          <span>Password</span>
          <strong>••••••••</strong>
        </div>

        <p className="settings-description">
          Password management will be connected to your
          account security API.
        </p>
      </section>

      {/* Notification preferences */}
      <section className="content-card settings-card">
        <div className="settings-heading">
          <Bell size={22} />
          <div>
            <h2>Notifications</h2>
            <p>Manage notification preferences</p>
          </div>
        </div>

        <div className="settings-detail">
          <div>
            <strong>Enable notifications</strong>
            <p>Show learning and study notifications</p>
          </div>

          <label className="settings-switch">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(event) =>
                setNotificationsEnabled(event.target.checked)
              }
            />
            <span />
          </label>
        </div>
      </section>

      {/* Appearance settings */}
      <section className="content-card settings-card">
        <div className="settings-heading">
          <Palette size={22} />
          <div>
            <h2>Appearance</h2>
            <p>Choose your preferred appearance</p>
          </div>
        </div>

        <div className="settings-detail">
          <span>Theme</span>

          <select
            value={appearance}
            onChange={(event) =>
              setAppearance(event.target.value as Theme)
            }
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <p className="settings-description">
          Your selected theme is applied across the application
          and saved automatically.
        </p>
      </section>

      {/* Privacy */}
      <section className="content-card settings-card">
        <div className="settings-heading">
          <ShieldCheck size={22} />
          <div>
            <h2>Privacy</h2>
            <p>Your account and personal information</p>
          </div>
        </div>

        <p className="settings-description">
          Your study activities and notifications are associated
          with your authenticated account.
        </p>
      </section>

    </div>
  );
}
