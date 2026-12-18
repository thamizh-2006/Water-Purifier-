import { useEffect, useRef, useState } from "react";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

export function useOrders() {
  const [orders, setOrders] = useState([]);
  const [customerProfiles, setCustomerProfiles] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customerError, setCustomerError] = useState("");
  const [newOrderIds, setNewOrderIds] = useState([]);
  const knownIds = useRef(null);
  const requestedProfileIds = useRef(new Set());

  useEffect(() => {
    const ordersQuery = collection(db, "orders");
    let active = true;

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

        const missingProfileIds = [...new Set(
          nextOrders.map((order) => order.userId).filter(Boolean)
        )].filter((uid) => !requestedProfileIds.current.has(uid));
        missingProfileIds.forEach((uid) => requestedProfileIds.current.add(uid));

        if (missingProfileIds.length) {
          Promise.all(missingProfileIds.map(async (uid) => {
            const profileSnapshot = await getDoc(doc(db, "users", uid));
            return [uid, profileSnapshot.exists() ? profileSnapshot.data() : null];
          }))
            .then((entries) => {
              if (!active) return;
              setCustomerProfiles((current) => ({
                ...current,
                ...Object.fromEntries(entries),
              }));
              setCustomerError("");
            })
            .catch(() => {
              missingProfileIds.forEach((uid) => requestedProfileIds.current.delete(uid));
              if (active) setCustomerError("Some customer details could not be loaded. Refresh to try again.");
            });
        }
      },
      (snapshotError) => {
        setError(snapshotError.message || "Unable to load orders.");
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { orders, customerProfiles, loading, error, customerError, newOrderIds };
}
