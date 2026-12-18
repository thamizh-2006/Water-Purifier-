import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function Services() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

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
    setUpdatingId(id);
    try {
      await updateDoc(doc(db, "serviceRequests", id), { status });
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">Support</p><h1>Service desk</h1></div>
        <div className="header-count"><strong>{requests.length}</strong><span>Service requests</span></div>
      </header>
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading requests...</span></div>
      ) : error ? (
        <div className="state-card state-error" role="alert">{error}</div>
      ) : requests.length === 0 ? (
        <div className="state-card"><strong>No service requests</strong></div>
      ) : (
        <div className="table-card"><div className="table-scroll">
          <table className="data-table service-table">
            <thead><tr><th>Product</th><th>Issue</th><th>Slot</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{requests.map((request) => (
              <tr key={request.id}>
                <td data-label="Product"><strong>{request.productName || "Service request"}</strong></td>
                <td data-label="Issue">{request.issue || "-"}</td>
                <td data-label="Preferred slot">{request.slot?.seconds ? new Date(request.slot.seconds * 1000).toLocaleString("en-IN") : String(request.slot || "-")}</td>
                <td data-label="Status"><span className={`status-badge status-${request.status}`}>{request.status || "open"}</span></td>
                <td data-label="Update status">
                  <select
                    className="status-select"
                    value={request.status || "open"}
                    disabled={updatingId === request.id}
                    onChange={(event) => updateStatus(request.id, event.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
