// RTDB `unavailableBuses/{busNumber}` — buses taken out of service, by a
// conductor ("Mark as Unavailable" in the NEX app → markBusUnavailable) or an
// operator (Manage Bus → markBusUnavailableByOperator, `source: "operator"`).
// Written only by Cloud Functions (clients can read, not write); the NEX
// conductor map subscribes to the same node. Entry:
// { busId, conductorId, line, routeId, routeName, lat, lng (null if unknown),
//   status: "unavailable", unavailableAt (ms), reportId, tripId,
//   notifiedAt (ms | null), notifiedCount, source?, markedBy? }.
// No conductorName (every signed-in NEX user can read this node) — resolve
// conductorId → name from `users`; older entries may still carry one.
//
// The notification bell (always loaded) uses this, so the RTDB and Functions
// SDKs are imported on demand to keep them out of the shell's chunk.

// Calls `callback` with the list sorted newest first (empty list on error).
// Returns the unsubscribe function. Line filtering happens in useUnavailableBuses.
export const subscribeToUnavailableBuses = (callback) => {
  let unsubscribe = () => {};
  let cancelled = false;

  Promise.all([import("firebase/database"), import("../lib/realtime")])
    .then(([{ ref, onValue }, { database }]) => {
      if (cancelled) return;
      unsubscribe = onValue(
        ref(database, "unavailableBuses"),
        (snapshot) => {
          const data = snapshot.val() || {};
          callback(
            Object.entries(data)
              .map(([key, entry]) => ({ ...entry, busId: entry?.busId || key }))
              .sort((a, b) => (b.unavailableAt ?? 0) - (a.unavailableAt ?? 0)),
          );
        },
        (error) => {
          console.error("Failed to subscribe to unavailable buses:", error);
          callback([]);
        },
      );
    })
    .catch((error) => {
      console.error("Failed to set up unavailable buses subscription:", error);
      callback([]);
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
};

// True when the entry has a usable map position.
export const hasPosition = (bus) => Number.isFinite(bus?.lat) && Number.isFinite(bus?.lng);

// The operator can't write RTDB directly — both changes go through callables.
const call = async (name, data, fallback) => {
  try {
    const [{ httpsCallable }, { functions }] = await Promise.all([
      import("firebase/functions"),
      import("../lib/functions"),
    ]);
    const result = await httpsCallable(functions, name)(data);
    return result.data;
  } catch (error) {
    console.error(`${name} failed:`, error);
    const message =
      error?.code === "functions/unavailable" || error?.code === "functions/deadline-exceeded"
        ? "Couldn't reach the server. Check your connection and try again."
        : error?.message && !/^internal$/i.test(error.message)
          ? error.message
          : fallback;
    throw new Error(message, { cause: error });
  }
};

// Manage Bus "Mark unavailable": takes a bus that isn't on a route out of
// service (no new trips) until it's returned to service. No 24 h expiry.
export const markBusUnavailable = (busId) =>
  call("markBusUnavailableByOperator", { busId }, "Couldn't mark the bus unavailable.");

// "Return to service" / "Mark available": removes the bus's unavailable entry.
// Conductors can then start trips on it again.
export const clearUnavailableBus = (busId) =>
  call("clearUnavailableBus", { busId }, "Couldn't return the bus to service.");
