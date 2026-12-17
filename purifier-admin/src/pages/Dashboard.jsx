import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

export default function Dashboard() {
  const [counts, setCounts] = useState({ orders: 0, dealers: 0, services: 0, products: 0 });
  const [revenue, setRevenue] = useState(0);
  const [pendingDealers, setPendingDealers] = useState(0);
  const [openServices, setOpenServices] = useState(0);
  const [weeklyOrders, setWeeklyOrders] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [statusCounts, setStatusCounts] = useState({ placed: 0, pending: 0, shipped: 0, delivered: 0 });
  const [bannerRipples, setBannerRipples] = useState([]);

  useEffect(() => {
    document.title = "Dashboard | PureFlow";
    const collections = ["orders", "users", "serviceRequests", "products"];
    const unsubscribes = collections.map((name) =>
      onSnapshot(collection(db, name), (snapshot) => {
        setCounts((current) => {
          if (name === "users") {
            const dealerDocs = snapshot.docs.filter((item) => item.data().role === "dealer");
            setPendingDealers(dealerDocs.filter((item) => item.data().dealerStatus === "pending").length);
            return { ...current, dealers: dealerDocs.length };
          }
          if (name === "orders") {
            const orderDocs = snapshot.docs;
            setRevenue(orderDocs.reduce((sum, item) => sum + Number(item.data().total || 0), 0));
            const sorted = orderDocs
              .map((item) => ({ id: item.id, ...item.data() }))
              .sort((a, b) => {
                const dateA = typeof a.createdAt?.toMillis === "function" ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
                const dateB = typeof b.createdAt?.toMillis === "function" ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
                return dateB - dateA;
              });
            setRecentOrders(sorted.slice(0, 5));
            setStatusCounts({
              placed: sorted.filter((item) => item.status === "placed").length,
              pending: sorted.filter((item) => item.status === "pending_payment").length,
              shipped: sorted.filter((item) => item.status === "shipped").length,
              delivered: sorted.filter((item) => item.status === "delivered").length,
            });
            const buckets = [0, 0, 0, 0, 0, 0, 0];
            const now = Date.now();
            orderDocs.forEach((item) => {
              const data = item.data();
              let date;
              if (typeof data.createdAt?.toDate === "function") date = data.createdAt.toDate();
              else date = new Date(data.createdAt || now);
              const dayIndex = Math.floor((now - date.getTime()) / 86400000);
              if (dayIndex >= 0 && dayIndex < 7) buckets[6 - dayIndex] += 1;
            });
            setWeeklyOrders(buckets);
          }
          if (name === "serviceRequests") {
            setOpenServices(snapshot.docs.filter((item) => item.data().status === "open").length);
          }
          const key = name === "orders"
            ? "orders"
            : name === "serviceRequests"
              ? "services"
              : "products";
          return { ...current, [key]: snapshot.size };
        });
      })
    );
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  const cards = [
    ["Orders", counts.orders, "All time"],
    ["Revenue", revenue, "All time"],
    ["Pending dealers", pendingDealers, "Needs review"],
    ["Open services", openServices, "Service queue"],
  ];
  const maxOrders = Math.max(...weeklyOrders, 1);
  const chartPoints = weeklyOrders
    .map((value, index) => `${18 + index * 54},${118 - (value / maxOrders) * 82}`)
    .join(" ");
  const chartLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const formatCurrency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(value);
  const totalStatuses = Object.values(statusCounts).reduce((sum, value) => sum + value, 0) || 1;
  const completion = Math.round((statusCounts.delivered / totalStatuses) * 100);
  const formatOrderDate = (value) => {
    if (!value) return "Recently";
    let date;
    if (typeof value?.toDate === "function") date = value.toDate();
    else date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Recently"
      : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(date);
  };
  const formatStatus = (status) =>
    (status || "pending_payment").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  const createBannerRipple = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ripple = {
      id: `${Date.now()}-${event.clientX}-${event.clientY}`,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    setBannerRipples((current) => [...current.slice(-4), ripple]);
    window.setTimeout(() => {
      setBannerRipples((current) => current.filter((item) => item.id !== ripple.id));
    }, 900);
  };

  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">Control center</p>
          <h1>Dashboard</h1>
        </div>
        <div className="header-status"><span /> Live</div>
      </header>

      <section className="welcome-banner" onMouseMove={createBannerRipple}>
        {bannerRipples.map((ripple) => (
          <span
            key={ripple.id}
            className="banner-cursor-ripple"
            style={{ left: ripple.x, top: ripple.y }}
            aria-hidden="true"
          />
        ))}
        <div>
          <p>Business overview</p>
          <h2>PureFlow operations</h2>
          <span>{counts.orders} orders · {counts.products} products · {counts.dealers} dealer accounts</span>
        </div>
        <div className="banner-visual" aria-hidden="true">
          <span className="banner-ring ring-one" />
          <span className="banner-ring ring-two" />
          <span className="banner-drop" />
        </div>
      </section>

      <div className="metric-grid">
        {cards.map(([label, value, caption]) => (
          <article className="metric-card" key={label}>
            <div>
              <strong>{label === "Revenue" ? formatCurrency(value) : value}</strong>
              <span className="metric-label">{label}</span>
              <small>{caption}</small>
            </div>
          </article>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="chart-card activity-card">
          <div className="section-heading">
            <div>
              <p>Activity</p>
              <h2>Orders · 7 days</h2>
            </div>
            <div className="chart-total">
              <strong>{counts.orders}</strong>
              <span>Total</span>
            </div>
          </div>
          <svg className="order-chart" viewBox="0 0 342 150" role="img" aria-label="Orders in the last seven days">
            <line x1="18" y1="36" x2="342" y2="36" />
            <line x1="18" y1="77" x2="342" y2="77" />
            <line x1="18" y1="118" x2="342" y2="118" />
            <polygon
              className="chart-area"
              points={`18,118 ${chartPoints} 342,118`}
            />
            <polyline points={chartPoints} />
            {weeklyOrders.map((value, index) => (
              <circle
                key={chartLabels[index]}
                cx={18 + index * 54}
                cy={118 - (value / maxOrders) * 82}
                r="3.5"
              />
            ))}
          </svg>
          <div className="chart-labels">
            {chartLabels.map((label) => <span key={label}>{label}</span>)}
          </div>
        </section>

        <aside className="operations-column">
          <section className="progress-card">
            <div className="section-heading">
              <div>
                <p>Fulfillment</p>
                <h2>Order progress</h2>
              </div>
              <span className="period-chip">Today</span>
            </div>
            <div className="progress-ring" style={{ "--progress": `${completion * 3.6}deg` }}>
              <div><strong>{completion}%</strong><span>Delivered</span></div>
            </div>
            <div className="progress-legend">
              <span><i className="legend-blue" /> Delivered <strong>{statusCounts.delivered}</strong></span>
              <span><i className="legend-sky" /> In progress <strong>{statusCounts.placed + statusCounts.shipped}</strong></span>
            </div>
          </section>

          <section className="agenda-card">
            <div className="section-heading">
              <div>
                <p>Today</p>
                <h2>Operations</h2>
              </div>
            </div>
            <div className="agenda-list">
              <div><span className="agenda-time">09:00</span><span><strong>Dealer approvals</strong><small>{pendingDealers} awaiting review</small></span></div>
              <div><span className="agenda-time">12:30</span><span><strong>Service requests</strong><small>{openServices} currently open</small></span></div>
              <div><span className="agenda-time">16:00</span><span><strong>Catalog review</strong><small>{counts.products} active products</small></span></div>
            </div>
          </section>
        </aside>
      </div>

      <section className="recent-card">
        <div className="section-heading">
          <div>
            <p>Latest</p>
            <h2>Recent orders</h2>
          </div>
          <span>{counts.orders} total</span>
        </div>
        {recentOrders.length === 0 ? (
          <div className="recent-empty">No orders yet</div>
        ) : (
          <div className="recent-table">
            {recentOrders.map((order) => (
              <div className="recent-row" key={order.id}>
                <div className="order-avatar">#{order.id.slice(0, 2).toUpperCase()}</div>
                <div className="recent-order"><strong>#{order.id.slice(0, 8)}</strong><small>{formatOrderDate(order.createdAt)}</small></div>
                <span className={`recent-status status-${order.status || "pending_payment"}`}>{formatStatus(order.status)}</span>
                <strong className="recent-total">{formatCurrency(order.total || 0)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
