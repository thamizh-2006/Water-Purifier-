import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { loginAdmin } from "../services/authService";

export default function Login() {
  const { user, loading, error: authError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Admin Login | PureFlow";
  }, []);

  if (loading) {
    return (
      <div className="full-loading" role="status">
        <span className="spinner" />
      </div>
    );
  }

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await loginAdmin(email.trim(), password);
    } catch (loginError) {
      setError(loginError.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand" aria-label="PureFlow administration">
        <div className="brand-mark" aria-hidden="true">
          <span />
        </div>
        <div className="water-visual" aria-hidden="true">
          <span className="water-ripple ripple-a" />
          <span className="water-ripple ripple-b" />
          <span className="water-ripple ripple-c" />
          <span className="water-drop drop-a" />
          <span className="water-drop drop-b" />
          <span className="water-drop drop-c" />
        </div>
        <div className="login-brand-copy">
          <p className="brand-kicker">PureFlow</p>
          <h1>Water purifier admin</h1>
          <p>Manage orders, dealers, services, and products from one place.</p>
        </div>
      </section>

      <section className="login-card-wrap">
        <div className="login-card">
          <div className="login-heading">
            <p className="eyebrow">Admin portal</p>
            <h2>Welcome back</h2>
            <p>Sign in with your administrator account.</p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          {authError && (
            <div className="alert alert-error" role="alert">
              {authError}
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <button className="primary-button login-button" type="submit" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
