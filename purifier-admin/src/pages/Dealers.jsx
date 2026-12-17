import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function Dealers() {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    document.title = "Dealers | PureFlow";
    return onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        setDealers(snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }))
          .filter((user) => user.role === "dealer"));
        setLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setLoading(false);
      }
    );
  }, []);

  const setStatus = async (id, dealerStatus) => {
    setUpdatingId(id);
    try {
      await updateDoc(doc(db, "users", id), { dealerStatus });
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">Partners</p><h1>Dealers</h1></div>
        <div className="header-count">{dealers.length} total</div>
      </header>
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading dealers...</span></div>
      ) : error ? (
        <div className="state-card state-error" role="alert">{error}</div>
      ) : dealers.length === 0 ? (
        <div className="state-card"><strong>No dealers yet</strong></div>
      ) : (
        <div className="table-card"><div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Shop</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{dealers.map((dealer) => (
              <tr key={dealer.id}>
                <td><strong>{dealer.name}</strong><small>{dealer.email}</small></td>
                <td>{dealer.shopName || "-"}</td>
                <td>{dealer.phone || "-"}</td>
                <td><span className={`status-badge status-${dealer.dealerStatus}`}>{dealer.dealerStatus || "pending"}</span></td>
                <td>
                  {dealer.dealerStatus !== "approved" ? (
                    <button className="view-button" disabled={updatingId === dealer.id} onClick={() => setStatus(dealer.id, "approved")}>Approve</button>
                  ) : (
                    <button className="view-button" disabled={updatingId === dealer.id} onClick={() => setStatus(dealer.id, "rejected")}>Reject</button>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
