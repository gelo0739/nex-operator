// Runs `deleteOne(item)` for every item, at most `concurrency` at a time. Each
// record is independent, so one failure doesn't stop the others.
// Resolves to { deleted: id[], failed: { id, error }[] } — never rejects.
export const deleteEach = async (items, deleteOne, concurrency = 10) => {
  const deleted = [];
  const failed = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const results = await Promise.allSettled(chunk.map((item) => deleteOne(item)));
    results.forEach((result, j) => {
      const { id } = chunk[j];
      if (result.status === "fulfilled") deleted.push(id);
      else {
        console.error(`Failed to delete ${id}:`, result.reason);
        failed.push({ id, error: result.reason });
      }
    });
  }
  return { deleted, failed };
};

// "Deleted 4 of 5. 1 couldn't be deleted …", or null when everything went.
export const deleteFailureMessage = ({ deleted, failed }, noun = "item") => {
  if (failed.length === 0) return null;
  const total = deleted.length + failed.length;
  if (total === 1) return `Couldn’t delete this ${noun}. Please try again.`;
  return `Deleted ${deleted.length} of ${total}. ${failed.length} couldn’t be deleted — they’re still selected, try again.`;
};
