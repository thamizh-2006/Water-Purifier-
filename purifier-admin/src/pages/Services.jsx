import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

function formatStatus(status) {
  return String(status || "open")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatSlot(value) {
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : typeof value?.seconds === "number"
      ? new Date(value.seconds * 1000)
      : value
        ? new Date(value)
        : null;

  if (date && !Number.isNaN(date.getTime())) {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }
  return typeof value === "string" && value.trim() ? value : "Not specified";
}

export default function Services() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    document.title = "Service desk | PureFlow";
    return onSnapshot(
      collection(db, "serviceRequests"),
      (snapshot) => {
        setRequests(snapshot.docs.map((item) => ({ id: item.id, ...item.data()})));
        setLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setLoading(false);
      }
    );
  }, []);

  const updateStatus = async (id, status) => {
    setStatusError("");
    setUpdatingId(id);
    try {
      await updateDoc(doc(db, "serviceRequests", id), { status });
    } catch (updateError) {
      setStatusError(updateError.message || "Unable to update the service request.");
    } finally {
      setUpdatingId("");
    }
  };

  const statusCounts = requests.reduce((counts, request) => {
    const status = request.status || "open";
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});
  const overview = [
    { label: "Open", value: statusCounts.open || 0, note: "Needs attention", tone: "open" },
    { label: "Scheduled", value: statusCounts.scheduled || 0, note: "Visit arranged", tone: "scheduled" },
    { label: "Completed", value: statusCounts.completed || 0, note: "Resolved requests", tone: "completed" },
  ];

  return (
    <div className="page-content">
      <header className="page-header service-page-header">
        <div className="service-page-intro">
          <p className="eyebrow">Customer care</p>
          <h1>Service desk</h1>
          <p>Manage service visits, track customer issues, and keep every request moving.</p>
        </div>
        <div className="header-count service-header-count">
          <strong>{requests.length}</strong>
          <span>Total<br />requests</span>
        </div>
      </header>
      {statusError ? <div className="alert alert-error" role="alert">{statusError}</div> : null}
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading requests...</span></div>
      ) : error ? (
        <div className="state-card state-error" role="alert">{error}</div>
      ) : (
        <>
          <section className="service-overview-grid" aria-label="Service request status summary">
            {overview.map((stat) => (
              <article className={`service-overview-card service-overview-${stat.tone}`} key={stat.label}>
                <span className="service-overview-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M5 6.5h14M5 12h14M5 17.5h8" />
                    <circle cx="18" cy="17.5" r="2.5" />
                  </svg>
                </span>
                <div className="service-overview-copy">
                  <span>{stat.label}</span>
                  <strong>{stat.value}</strong>
                </div>
                <small>{stat.note}</small>
              </article>
            ))}
          </section>

          {requests.length === 0 ? (
            <div className="state-card service-empty-state">
              <span className="service-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M4 5.5h16v13H4zM8 9h8M8 13h5" />
                </svg>
              </span>
              <strong>No service requests yet</strong>
              <span>New customer requests will appear here automatically.</span>
            </div>
          ) : (
            <div className="service-request-grid">
              {requests.map((request) => {
                const status = request.status || "open";
                const requestLabel = `#${request.id.slice(0, 8).toUpperCase()}`;
                const statusOptions = ["open", "scheduled", "completed", "cancelled"];

                return (
                  <article className={`service-request-card service-request-${status}`} key={request.id}>
                    <div className="service-request-heading">
                      <span className="service-request-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none">
                          <path d="M4.5 6.5h15v11h-15zM8 10h8M8 14h5" />
                          <path d="m15.5 17.5 2 2 3.5-3.5" />
                        </svg>
                      </span>
                      <div className="service-request-reference">
                        <span>Service request</span>
                        <strong>{requestLabel}</strong>
                      </div>
                      <span className={`status-badge status-${status}`}>{formatStatus(status)}</span>
                    </div>

                    <div className="service-request-product">
                      <span>Product</span>
                      <h2>{request.productName || "Service request"}</h2>
                    </div>

                    <div className="service-request-issue">
                      <span>Issue reported</span>
                      <p>{request.issue || "No issue details provided."}</p>
                    </div>

                    <div className="service-request-slot">
                      <span className="service-slot-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none">
                          <rect x="4" y="5.5" width="16" height="15" rx="2" />
                          <path d="M8 3.5v4M16 3.5v4M4 10h16M8 13.5h3M8 17h5" />
                        </svg>
                      </span>
                      <div>
                        <span>Preferred service slot</span>
                        <strong>{formatSlot(request.slot)}</strong>
                      </div>
                    </div>

                    <footer className="service-request-footer">
                      <label htmlFor={`service-status-${request.id}`}>Update status</label>
                      <div className="service-status-control">
                        <select
                          id={`service-status-${request.id}`}
                          className={`status-select service-status-select status-${status}`}
                          value={status}
                          disabled={updatingId === request.id}
                          onChange={(event) => updateStatus(request.id, event.target.value)}
                        >
                          {!statusOptions.includes(status) ? (
                            <option value={status}>{formatStatus(status)}</option>
                          ) : null}
                          <option value="open">Open</option>
                          <option value="scheduled">Scheduled</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        {updatingId === request.id ? <span className="service-saving">Saving…</span> : null}
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
