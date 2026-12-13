import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { LOST_ITEMS_COLLECTION } from "../utils/lostItems";

const MAX_TRACKED = 50;

/**
 * Live list of lost-item reports still PENDING on the operator's line, newest
 * first (capped at 50 — the bell then shows "50+"). Same shape as
 * useNewFeedback; backed by the lost_item_reports (line, status, createdAt desc)
 * index.
 * `since` (Timestamp | null): only reports filed after it — the operator's
 * `notificationsClearedAt`, so cleared notifications stay cleared.
 * Returns { items, count, capped }.
 */
export default function useNewLostItems(line, since = null) {
  const [result, setResult] = useState({ key: null, items: [] });
  const sinceMs = since?.toMillis?.() ?? null;
  const key = line ? `${line}|${sinceMs ?? ""}` : null;

  useEffect(() => {
    if (!line) return undefined;
    const constraints = [where("line", "==", line), where("status", "==", "PENDING")];
    if (since) constraints.push(where("createdAt", ">", since));
    const pendingQuery = query(
      collection(db, LOST_ITEMS_COLLECTION),
      ...constraints,
      orderBy("createdAt", "desc"),
      limit(MAX_TRACKED),
    );
    return onSnapshot(
      pendingQuery,
      (snapshot) => setResult({ key, items: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) }),
      (error) => {
        console.error("Failed to subscribe to new lost item reports:", error);
        setResult({ key, items: [] });
      },
    );
    // `since` is represented by sinceMs inside `key`.
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = result.key === key ? result.items : [];
  return { items, count: items.length, capped: items.length >= MAX_TRACKED };
}
