import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export function updateOrderStatus(orderId, status) {
  return updateDoc(doc(db, "orders", orderId), { status });
}
