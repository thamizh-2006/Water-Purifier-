import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

export function useOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newOrderIds, setNewOrderIds] = useState([]);
  const knownIds = useRef(null);

  useEffect(() => {
    const ordersQuery = collection(db, "orders");

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const nextOrders = snapshot.docs
          .map((document) => ({
            id: document.id,
            ...document.data(),
          }))
          .sort((first, second) => {
            const getTimestamp = (value) => {
              if (!value) return 0;
              if (typeof value?.toMillis === "function") return value.toMillis();
              if (typeof value === "number") return value;
              const parsed = new Date(value).getTime();
              return Number.isNaN(parsed) ? 0 : parsed;
            };

            return getTimestamp(second.createdAt) - getTimestamp(first.createdAt);
          });

        if (knownIds.current === null) {
          knownIds.current = new Set(nextOrders.map((order) => order.id));
        } else {
          const incomingIds = nextOrders
            .filter((order) => !knownIds.current.has(order.id))
            .map((order) => order.id);

          if (incomingIds.length) {
            setNewOrderIds((current) => [...new Set([...current, ...incomingIds])]);
            window.setTimeout(() => {
              setNewOrderIds((current) =>
                current.filter((id) => !incomingIds.includes(id))
              );
            }, 10000);
          }

          knownIds.current = new Set(nextOrders.map((order) => order.id));
        }

        setOrders(nextOrders);
        setLoading(false);
        setError("");
      },
      (snapshotError) => {
        setError(snapshotError.message || "Unable to load orders.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  return { orders, loading, error, newOrderIds };
}
