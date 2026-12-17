import React from "react";

export default class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Admin panel render error", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="full-loading">
          <div className="state-card state-error" role="alert">
            <strong>The admin panel could not render</strong>
            <span>{this.state.error.message || "Please refresh and try again."}</span>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
