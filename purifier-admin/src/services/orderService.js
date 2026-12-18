import { doc, getFirestore, serverTimestamp, updateDoc } from "firebase/firestore";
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

    await updateDoc(doc(getFirestore(), "orders", orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return { status };
  })();
}
