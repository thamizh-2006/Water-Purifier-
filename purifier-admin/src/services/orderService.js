import { collection, doc, getFirestore, serverTimestamp, writeBatch } from "firebase/firestore";
import { auth } from "../firebase";

export const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export function updateOrderStatus(orderId, status) {
  return (async () => {
    const user = auth.currentUser;
    if (!user) throw new Error("Sign in again before updating an order.");
    if (!ORDER_STATUSES.includes(status)) {
      throw new Error("Choose a valid order status.");
    }

    const db = getFirestore();
    const updatedAt = serverTimestamp();
    const orderRef = doc(db, "orders", orderId);
    const historyRef = doc(collection(db, "orders", orderId, "statusHistory"));
    const batch = writeBatch(db);
    batch.update(orderRef, {
      status,
      updatedAt,
    });
    batch.set(historyRef, {
      status,
      updatedAt,
      actorUid: user.uid,
      source: "admin",
    });
    await batch.commit();
    return { status };
  })();
}
