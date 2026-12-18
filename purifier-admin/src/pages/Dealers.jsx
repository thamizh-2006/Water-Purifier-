import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function Dealers() {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("name-asc");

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

  const visibleDealers = dealers
    .filter((dealer) => {
      const query = search.trim().toLowerCase();
      const matchesSearch = !query || [dealer.name, dealer.email, dealer.shopName, dealer.phone]
        .some((value) => String(value || "").toLowerCase().includes(query));
      return matchesSearch && (!statusFilter || (dealer.dealerStatus || "pending") === statusFilter);
    })
    .sort((a, b) => sort === "shop-asc"
      ? String(a.shopName || "").localeCompare(String(b.shopName || ""))
      : String(a.name || "").localeCompare(String(b.name || "")));

  return (
    <div className="page-content">
      <header className="page-header">
        <div><p className="eyebrow">Partners</p><h1>Dealers</h1></div>
        <div className="header-count"><strong>{dealers.length}</strong><span>Dealers total</span></div>
      </header>
      {loading ? (
        <div className="state-card"><span className="spinner" /><span>Loading dealers...</span></div>
      ) : error ? (
        <div className="state-card state-error" role="alert">{error}</div>
      ) : dealers.length === 0 ? (
        <div className="state-card"><strong>No dealers yet</strong></div>
      ) : (
        <>
        <div className="list-toolbar">
          <input aria-label="Search dealers" placeholder="Search name, shop, email or phone..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <select aria-label="Filter dealers by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {["pending", "approved", "rejected"].map((status) => <option value={status} key={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
          </select>
          <select aria-label="Sort dealers" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="name-asc">Name A-Z</option>
            <option value="shop-asc">Shop A-Z</option>
          </select>
        </div>
        {visibleDealers.length === 0 ? <div className="state-card"><strong>No dealers match these filters</strong></div> : (
        <div className="dealer-card-grid">
          {visibleDealers.map((dealer) => {
            const status = dealer.dealerStatus || "pending";
            const displayName = dealer.name || "Dealer applicant";
            return (
              <article className={`dealer-card dealer-card-${status}`} key={dealer.id}>
                <div className="dealer-card-heading">
                  <div className="dealer-avatar" aria-hidden="true">
                    {displayName.trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="dealer-identity">
                    <h2 title={displayName}>{displayName}</h2>
                    {dealer.email ? (
                      <a href={`mailto:${dealer.email}`} title={dealer.email}>{dealer.email}</a>
                    ) : (
                      <span>Email not provided</span>
                    )}
                  </div>
                  <span className={`status-badge status-${status}`}>{status}</span>
                </div>

                <div className="dealer-card-details">
                  <div className="dealer-detail">
                    <span>Shop name</span>
                    <strong>{dealer.shopName || "Not provided"}</strong>
                  </div>
                  <div className="dealer-detail">
                    <span>Phone</span>
                    {dealer.phone ? (
                      <a href={`tel:${dealer.phone}`}>{dealer.phone}</a>
                    ) : (
                      <strong>Not provided</strong>
                    )}
                  </div>
                </div>

                <div className="dealer-card-footer">
                  <span>{status === "pending" ? "Awaiting review" : status === "approved" ? "Wholesale access enabled" : "Application rejected"}</span>
                  <button
                    className={`dealer-action-button ${status === "approved" ? "dealer-action-reject" : ""}`}
                    type="button"
                    disabled={updatingId === dealer.id}
                    onClick={() => setStatus(dealer.id, status === "approved" ? "rejected" : "approved")}
                  >
                    {updatingId === dealer.id
                      ? "Updating..."
                      : status === "approved"
                        ? "Reject access"
                        : "Approve dealer"}
                  </button>
                </div>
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
