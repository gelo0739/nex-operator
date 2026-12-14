// Report photos (feedback tickets, lost items). New reports store a private
// Storage path (readable only by the reporter and operators — storage.rules);
// reports from before the lockdown stored a public download URL.
export const resolvePhotoUrl = async (path, legacyUrl) => {
  if (path) {
    // Loaded on demand so the Storage SDK stays out of the always-loaded chunk.
    const [{ getDownloadURL, ref }, { storage }] = await Promise.all([import("firebase/storage"), import("../lib/storage")]);
    return getDownloadURL(ref(storage, path));
  }
  return legacyUrl ?? null;
};

// Deletes report photos by their private Storage path (before the report doc
// itself — storage.rules checks the operator's line against that doc). Files
// that are already gone are fine. Legacy public URLs can't be deleted from the
// browser; purgeOrphanPhotos removes those files after 366 days.
export const deleteReportPhotos = async (paths) => {
  const list = paths.filter(Boolean);
  if (list.length === 0) return;
  const [{ deleteObject, ref }, { storage }] = await Promise.all([import("firebase/storage"), import("../lib/storage")]);
  await Promise.all(
    list.map((path) =>
      deleteObject(ref(storage, path)).catch((error) => {
        if (error?.code !== "storage/object-not-found") throw error;
      }),
    ),
  );
};
