import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db } from "../lib/firebase";
import { storage } from "../lib/storage";

// FARE GUIDES — fare chart photos shown in the NEX app's Fare Guide screen
// (commuter → Routes → "Fare Guide"). Firestore `fareGuides/{id}`:
//   { title, description, effectiveDate (free text), source, imageUrl (public
//     download URL), imagePath (Storage path), order (ascending), active
//     (false hides it in the app), line, createdAt, createdBy,
//     updatedAt (= the IMAGE version — only changes when a new photo is
//     uploaded; NEX re-downloads the chart when it changes), editedAt, editedBy }
// Storage: fare_guides/{line}/{guideId}/{timestamp}.{ext} (public read).
// Shared across all lines for now (NEX lists every doc); `line` is stored so
// guides can become per-line later.
export const FARE_GUIDES_COLLECTION = "fareGuides";

export const FARE_GUIDE_SOURCES = [
  { value: "operator", label: "Our fare rates", hint: "Exactly what your buses charge" },
  { value: "ltfrb", label: "LTFRB fare matrix", hint: "Official fare guide chart from the LTFRB" },
  { value: "government", label: "Government advisory", hint: "Other official fare updates or advisories" },
];
export const fareGuideSourceLabel = (value) =>
  FARE_GUIDE_SOURCES.find((s) => s.value === value)?.label ?? "Fare guide";

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 500;
export const EFFECTIVE_DATE_MAX = 60;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // storage.rules limit
// Commuters download every chart (often on a weak signal), so big phone
// photos are scaled down. 2560 px on the long side keeps fare tables legible.
const MAX_DIMENSION = 2560;
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;

// Returns the file to upload: the original when it's already small, else a
// JPEG scaled to MAX_DIMENSION. Throws a readable Error for unusable files.
export const prepareChartImage = async (file) => {
  if (!ACCEPTED_IMAGE_TYPES.includes(file?.type)) {
    throw new Error("Use a JPG, PNG or WebP image.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That image couldn't be read. Try another file.");
  }
  try {
    const longSide = Math.max(bitmap.width, bitmap.height);
    if (longSide <= MAX_DIMENSION && file.size <= SHRINK_ABOVE_BYTES) return file;

    const scale = Math.min(1, MAX_DIMENSION / longSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff"; // transparent PNG areas → white, not black
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) throw new Error("That image couldn't be processed. Try another file.");
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error("The image is too large (over 10 MB).");
    return blob;
  } finally {
    bitmap.close();
  }
};

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const uploadChart = async (line, guideId, image) => {
  const path = `fare_guides/${line}/${guideId}/${Date.now()}.${EXTENSIONS[image.type] ?? "jpg"}`;
  const fileRef = ref(storage, path);
  try {
    await uploadBytes(fileRef, image, { contentType: image.type, cacheControl: "public, max-age=31536000" });
    return { imagePath: path, imageUrl: await getDownloadURL(fileRef) };
  } catch (error) {
    throw tagStep(error, "photo upload");
  }
};

const tagStep = (error, step) => {
  if (error && typeof error === "object" && !error.step) error.step = step;
  return error;
};

// Readable reason for the form, so a failure says what was refused.
const describe = (error) => {
  const code = error?.code ?? "";
  if (code === "storage/unauthorized" || code === "permission-denied") {
    return `the ${error.step ?? "request"} was refused by the security rules (${code})`;
  }
  if (code === "storage/retry-limit-exceeded" || code === "unavailable") {
    return `couldn't reach the server — check your connection (${code})`;
  }
  return `${error?.step ?? "request"} failed${code ? ` (${code})` : ""}`;
};

const removeFile = async (path) => {
  if (!path) return;
  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    if (error?.code !== "storage/object-not-found") console.warn("Could not delete old fare chart:", error);
  }
};

const wrap = async (action, fallback) => {
  try {
    return await action();
  } catch (error) {
    console.error(fallback, error?.step, error?.code, error);
    if (error?.message && !error.code) throw error; // our own readable errors
    throw new Error(`${fallback.replace(/\. Please try again\.$/, "")} — ${describe(error)}.`, { cause: error });
  }
};

const textFields = ({ title, description, effectiveDate, source }) => ({
  title: title.trim().slice(0, TITLE_MAX),
  description: (description ?? "").trim().slice(0, DESCRIPTION_MAX),
  effectiveDate: (effectiveDate ?? "").trim().slice(0, EFFECTIVE_DATE_MAX),
  source,
});

// New guide, shown in the app right away (active), after the existing ones.
export const createFareGuide = ({ fields, image, line, uid, order }) =>
  wrap(async () => {
    const guideRef = doc(collection(db, FARE_GUIDES_COLLECTION));
    const uploaded = await uploadChart(line, guideRef.id, image);
    try {
      await setDoc(guideRef, {
        ...textFields(fields),
        ...uploaded,
        order,
        active: true,
        line,
        createdAt: serverTimestamp(),
        createdBy: uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      await removeFile(uploaded.imagePath); // don't leave an orphaned upload
      throw tagStep(error, "fare guide save");
    }
    return guideRef.id;
  }, "Couldn't save the fare guide. Please try again.");

// Edits the text; with `image`, also replaces the photo (new version for NEX).
export const updateFareGuide = ({ guide, fields, image, uid }) =>
  wrap(async () => {
    const changes = { ...textFields(fields), editedAt: serverTimestamp(), editedBy: uid };
    if (image) {
      Object.assign(changes, await uploadChart(guide.line, guide.id, image), { updatedAt: serverTimestamp() });
    }
    await updateDoc(doc(db, FARE_GUIDES_COLLECTION, guide.id), changes).catch((error) => {
      throw tagStep(error, "fare guide save");
    });
    if (image) await removeFile(guide.imagePath);
  }, "Couldn't update the fare guide. Please try again.");

// Hide / show in the app without deleting.
export const setFareGuideActive = (guide, active, uid) =>
  wrap(
    () => updateDoc(doc(db, FARE_GUIDES_COLLECTION, guide.id), { active, editedAt: serverTimestamp(), editedBy: uid }),
    active ? "Couldn't show the fare guide." : "Couldn't hide the fare guide.",
  );

// Swaps the display order of two guides.
export const swapFareGuideOrder = (a, b, uid) =>
  wrap(async () => {
    const batch = writeBatch(db);
    const stamp = { editedAt: serverTimestamp(), editedBy: uid };
    batch.update(doc(db, FARE_GUIDES_COLLECTION, a.id), { order: b.order, ...stamp });
    batch.update(doc(db, FARE_GUIDES_COLLECTION, b.id), { order: a.order, ...stamp });
    await batch.commit();
  }, "Couldn't change the order. Please try again.");

export const deleteFareGuide = (guide) =>
  wrap(async () => {
    await deleteDoc(doc(db, FARE_GUIDES_COLLECTION, guide.id));
    await removeFile(guide.imagePath);
  }, "Couldn't delete the fare guide. Please try again.");
