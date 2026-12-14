import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { FARE_GUIDES_COLLECTION } from "../utils/fareGuides";

// Same order as the NEX app: `order` ascending, then title.
const byOrder = (a, b) =>
  (a.order ?? 0) - (b.order ?? 0) || String(a.title ?? "").localeCompare(String(b.title ?? ""));

/**
 * Live list of all fare guides (shared across lines for now — the NEX app
 * shows every one). Returns { guides, loading, error }.
 */
export default function useFareGuides() {
  const [state, setState] = useState({ loaded: false, guides: [], error: null });

  useEffect(
    () =>
      onSnapshot(
        collection(db, FARE_GUIDES_COLLECTION),
        (snapshot) =>
          setState({
            loaded: true,
            error: null,
            guides: snapshot.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byOrder),
          }),
        (error) => {
          console.error("Failed to subscribe to fare guides:", error);
          setState({ loaded: true, guides: [], error });
        },
      ),
    [],
  );

  return { guides: state.guides, loading: !state.loaded, error: state.error };
}
