/**
 * A gallery being edited: the photos already on the listing, and files picked
 * on this device that have not been uploaded yet. Nothing reaches Storage or
 * the listing until the editor is saved, so an owner can preview, reorder and
 * change their mind first.
 *
 * Pure — no Firebase, no React Native — so `npm test` covers it. The ordering
 * helpers (makeCover, movePhoto, …) in listing-model.ts work on these too.
 */

import type { VenueImage } from './venues.ts';

/** One photo in the editor: saved already, or picked and waiting to upload. */
export type DraftPhoto =
  | { key: string; state: 'saved'; image: VenueImage }
  | { key: string; state: 'local'; uri: string };

/** A file the picker handed back, with what it knows about it. */
export type PickedFile = {
  uri: string;
  /** e.g. image/jpeg. Not every platform reports it. */
  mimeType?: string | null;
  /** In bytes. Not every platform reports it. */
  fileSize?: number | null;
  fileName?: string | null;
};

/**
 * What a picked file may be before it is compressed. Every photo is
 * re-encoded as a JPEG under 1200px wide before upload, and Storage and the
 * functions check the result again; this only stops a file that is plainly
 * not a photo, or absurdly large, before the work of compressing it.
 */
export const ACCEPTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;
export const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

const EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

/** Why a picked file cannot be used, or null when it can. */
export function pickedFileProblem(file: PickedFile): string | null {
  const type = file.mimeType?.toLowerCase() ?? '';
  const name = file.fileName ?? '';
  const knownType = type
    ? (ACCEPTED_TYPES as readonly string[]).includes(type)
    : !name || EXTENSIONS.test(name);
  if (!knownType) {
    return `${name || 'That file'} isn’t a photo we can use. Try a JPEG, PNG, WebP or HEIC.`;
  }
  if (typeof file.fileSize === 'number' && file.fileSize > MAX_ORIGINAL_BYTES) {
    return `${name || 'That photo'} is larger than 25 MB. Try a smaller one.`;
  }
  return null;
}

/** A stable key for a saved photo, so a tile keeps its identity when moved. */
export function imageKey(image: VenueImage): string {
  return image.kind === 'upload' ? image.path : 'reference';
}

export function draftFromImages(images: readonly VenueImage[]): DraftPhoto[] {
  return images.map((image) => ({ key: imageKey(image), state: 'saved', image }));
}

let localCounter = 0;

/** A picked file, as a tile in the editor. */
export function localPhoto(uri: string): DraftPhoto {
  localCounter += 1;
  return { key: `local:${localCounter}:${uri.slice(-24)}`, state: 'local', uri };
}

/** Whether the draft says something different from what is saved. */
export function draftChanged(draft: readonly DraftPhoto[], saved: readonly VenueImage[]): boolean {
  if (draft.some((photo) => photo.state === 'local')) return true;
  if (draft.length !== saved.length) return true;
  return draft.some((photo, i) => photo.state !== 'saved' || imageKey(photo.image) !== imageKey(saved[i]));
}

export function pendingCount(draft: readonly DraftPhoto[]): number {
  return draft.filter((photo) => photo.state === 'local').length;
}

export type CommitResult = {
  /** The draft afterwards: uploaded files become saved photos, failures stay local. */
  draft: DraftPhoto[];
  /** The gallery to save, in order, or null if any upload failed. */
  images: VenueImage[] | null;
  failed: number;
  lastError: string;
};

/**
 * Uploads every waiting file, in gallery order, and says what to save. If any
 * upload fails nothing should be saved: the gallery would come out in a
 * different order from the one on screen. The files that did upload become
 * saved photos in the draft, so trying again uploads only what is left.
 */
export async function commitDraft(
  draft: readonly DraftPhoto[],
  upload: (uri: string) => Promise<VenueImage>,
): Promise<CommitResult> {
  const next: DraftPhoto[] = [];
  let failed = 0;
  let lastError = '';
  for (const photo of draft) {
    if (photo.state === 'saved') {
      next.push(photo);
      continue;
    }
    try {
      const image = await upload(photo.uri);
      next.push({ key: photo.key, state: 'saved', image });
    } catch (error) {
      failed += 1;
      lastError = error instanceof Error ? error.message : '';
      next.push(photo);
    }
  }
  return {
    draft: next,
    images: failed === 0 ? next.map((photo) => (photo as { image: VenueImage }).image) : null,
    failed,
    lastError,
  };
}

/** "3 photos couldn’t be uploaded. <reason>" */
export function uploadFailureMessage(failed: number, lastError: string): string {
  const what = failed === 1 ? 'One photo' : `${failed} photos`;
  return `${what} couldn’t be uploaded, so nothing was saved yet. ${lastError}`.trim();
}
