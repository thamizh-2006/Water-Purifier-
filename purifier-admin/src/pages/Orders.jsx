import { useEffect, useState } from "react";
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
  const { orders, loading, error, newOrderIds } = useOrders();
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState("");
  const [statusError, setStatusError] = useState("");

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

  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">Commerce</p>
          <h1>Orders</h1>
        </div>
        <div className="header-count">{orders.length} total</div>
      </header>

      {statusError && <div className="alert alert-error">{statusError}</div>}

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
        <div className="table-card">
          <div className="table-scroll">
            <table className="data-table">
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
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className={newOrderIds.includes(order.id) ? "new-row" : ""}
                  >
                    <td>
                      <button
                        type="button"
                        className="order-id"
                        onClick={() => setSelectedOrder(order)}
                        title={order.id}
                      >
                        #{order.id.slice(0, 8)}
                      </button>
                    </td>
                    <td>
                      <strong>{order.address?.name || "Customer"}</strong>
                      <small>{order.role || "customer"}</small>
                    </td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td><strong>{formatCurrency(order.total)}</strong></td>
                    <td>
                      <select
                        className={`status-select status-${order.status || "pending_payment"}`}
                        value={order.status || "pending_payment"}
                        disabled={updatingId === order.id}
                        onChange={(event) => changeStatus(order.id, event.target.value)}
                        aria-label={`Status for order ${order.id}`}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {formatStatus(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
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

      {selectedOrder && (
        <>
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close order details"
            onClick={() => setSelectedOrder(null)}
          />
          <aside className="details-drawer" aria-label="Order details">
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
          </aside>
        </>
      )}
    </div>
  );
}
