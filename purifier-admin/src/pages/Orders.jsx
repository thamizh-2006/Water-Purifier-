import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useOrders } from "../hooks/useOrders";
import { ORDER_STATUSES, updateOrderStatus } from "../services/orderService";

function formatDate(value) {
  if (!value) return "N/A";
  let date;
  if (typeof value?.toDate === "function") date = value.toDate();
  else if (typeof value === "number") date = new Date(value);
  else date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(status) {
  return (status || "pending_payment")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

export default function Orders() {
  const { orders, customerProfiles, loading, error, customerError, newOrderIds } = useOrders();
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState("");
  const [statusError, setStatusError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("date-desc");
  const [minTotal, setMinTotal] = useState("");
  const [maxTotal, setMaxTotal] = useState("");

  useEffect(() => {
    document.title = "Orders | PureFlow";
  }, []);

  const changeStatus = async (orderId, status) => {
    setStatusError("");
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, status);
    } catch (updateError) {
      setStatusError(updateError.message || "Unable to update order status.");
    } finally {
      setUpdatingId("");
    }
  };

  const visibleOrders = orders
    .filter((order) => {
      const query = search.trim().toLowerCase();
      const matchesSearch = !query || [
        order.id,
        order.address?.name,
        order.address?.email,
        order.userId,
        customerProfiles[order.userId]?.name,
        customerProfiles[order.userId]?.email,
        ...(order.items || []).map((item) => item.name),
      ].some((value) => String(value || "").toLowerCase().includes(query));
      const total = Number(order.total || 0);
      return matchesSearch
        && (!statusFilter || (order.status || "pending_payment") === statusFilter)
        && (minTotal === "" || total >= Number(minTotal))
        && (maxTotal === "" || total <= Number(maxTotal));
    })
    .sort((a, b) => {
      if (sort === "date-asc" || sort === "date-desc") {
        const aDate = typeof a.createdAt?.toMillis === "function" ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const bDate = typeof b.createdAt?.toMillis === "function" ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return sort === "date-asc" ? aDate - bDate : bDate - aDate;
      }
      return sort === "total-asc"
        ? Number(a.total || 0) - Number(b.total || 0)
        : Number(b.total || 0) - Number(a.total || 0);
    });
  const orderStatuses = [...new Set([
    ...ORDER_STATUSES,
    ...orders.map((order) => order.status || "pending_payment"),
  ])];
  const getCustomerName = (order) => {
    const profile = customerProfiles[order.userId];
    return order.customerName
      || order.address?.name
      || profile?.name
      || profile?.email
      || (profile === null && order.userId
        ? `User ${order.userId.slice(0, 8)}`
        : "Loading customer details…");
  };

  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">Commerce</p>
          <h1>Orders</h1>
        </div>
        <div className="header-count"><strong>{orders.length}</strong><span>Orders total</span></div>
      </header>

      {statusError && <div className="alert alert-error">{statusError}</div>}
      {customerError && <div className="alert alert-error" role="alert">{customerError}</div>}

      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          <span>Loading orders...</span>
        </div>
      ) : error ? (
        <div className="state-card state-error" role="alert">
          <strong>Could not load orders</strong>
          <span>{error}</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="state-card">
          <strong>No orders yet</strong>
          <span>New orders will appear here automatically.</span>
        </div>
      ) : (
        <>
        <div className="list-toolbar">
          <input aria-label="Search orders" placeholder="Search order, customer or user ID..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <select aria-label="Filter orders by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {orderStatuses.map((status) => <option key={status} value={status}>{formatStatus(status)}</option>)}
          </select>
          <select aria-label="Sort orders" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="total-desc">Total high to low</option>
            <option value="total-asc">Total low to high</option>
          </select>
          <div className="price-range-filter" role="group" aria-label="Filter orders by total price">
            <label>
              <span>Min total</span>
              <input type="number" min="0" inputMode="decimal" placeholder="No minimum" value={minTotal} onChange={(event) => setMinTotal(event.target.value)} />
            </label>
            <label>
              <span>Max total</span>
              <input type="number" min="0" inputMode="decimal" placeholder="No maximum" value={maxTotal} onChange={(event) => setMaxTotal(event.target.value)} />
            </label>
          </div>
        </div>
        {visibleOrders.length === 0 ? <div className="state-card"><strong>No orders match these filters</strong></div> : (
        <div className="table-card">
          <div className="table-scroll">
            <table className="data-table order-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr
                    key={order.id}
                    className={`order-row ${newOrderIds.includes(order.id) ? "new-row" : ""}`}
                  >
                    <td data-label="Order ID">
                      <button
                        type="button"
                        className="order-id"
                        onClick={() => setSelectedOrder(order)}
                        title={order.id}
                      >
                        #{order.id.slice(0, 8)}
                      </button>
                    </td>
                    <td data-label="Customer">
                      <strong>{getCustomerName(order)}</strong>
                      {customerProfiles[order.userId]?.email && customerProfiles[order.userId]?.name ? (
                        <small>{customerProfiles[order.userId].email}</small>
                      ) : null}
                      <small>{order.role || "customer"}</small>
                    </td>
                    <td data-label="Date">{formatDate(order.createdAt)}</td>
                    <td data-label="Total"><strong>{formatCurrency(order.total)}</strong></td>
                    <td data-label="Status">
                      <select
                        className={`status-select order-status-select status-${order.status || "pending_payment"}`}
                        value={order.status || "pending_payment"}
                        disabled={updatingId === order.id}
                        onChange={(event) => changeStatus(order.id, event.target.value)}
                        aria-label={`Status for order ${order.id}`}
                      >
                        {orderStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatStatus(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Action">
                      <button
                        type="button"
                        className="view-button"
                        onClick={() => setSelectedOrder(order)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}
        </>
      )}

      {selectedOrder && createPortal(
        <>
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close order details"
            onClick={() => setSelectedOrder(null)}
          />
          <section className="order-modal" role="dialog" aria-modal="true" aria-label="Order details">
            <div className="drawer-header">
              <div>
                <p className="eyebrow">Order details</p>
                <h2>#{selectedOrder.id}</h2>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="drawer-section">
              <span className={`status-badge status-${selectedOrder.status || "pending_payment"}`}>
                {formatStatus(selectedOrder.status)}
              </span>
              <span className="drawer-date">{formatDate(selectedOrder.createdAt)}</span>
            </div>

            <div className="drawer-section">
              <h3>Items</h3>
              {(selectedOrder.items || []).length ? (
                selectedOrder.items.map((item, index) => (
                  <div className="order-item" key={`${item.productId}-${index}`}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>Qty {item.qty} × {formatCurrency(item.unitPrice)}</small>
                    </div>
                    <strong>{formatCurrency(item.qty * item.unitPrice)}</strong>
                  </div>
                ))
              ) : (
                <p className="muted">No items recorded.</p>
              )}
              <div className="order-total">
                <span>Total</span>
                <strong>{formatCurrency(selectedOrder.total)}</strong>
              </div>
            </div>

            <div className="drawer-section">
              <h3>Delivery address</h3>
              <p>{typeof selectedOrder.address === "string"
                ? selectedOrder.address
                : selectedOrder.address?.line || "No address provided"}</p>
              {(selectedOrder.lat != null || selectedOrder.lng != null) && (
                <small>Location: {selectedOrder.lat}, {selectedOrder.lng}</small>
              )}
            </div>

            <div className="drawer-section">
              <h3>Payment</h3>
              <dl className="detail-list">
                <div>
                  <dt>Razorpay order</dt>
                  <dd>{selectedOrder.razorpayOrderId || "N/A"}</dd>
                </div>
                <div>
                  <dt>Payment ID</dt>
                  <dd>{selectedOrder.paymentId || "N/A"}</dd>
                </div>
                <div>
                  <dt>User ID</dt>
                  <dd>{selectedOrder.userId || "N/A"}</dd>
                </div>
              </dl>
            </div>
          </section>
        </>,
        document.body
      )}
    </div>
  );
}
