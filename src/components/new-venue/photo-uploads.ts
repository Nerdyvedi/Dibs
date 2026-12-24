import { useCallback, useMemo, useRef, useState } from 'react';

import { makeCover, movePhoto, removePhoto } from '@/lib/listing-model';
import { MAX_PHOTOS } from '@/lib/new-venue-model';
import type { PickedFile } from '@/lib/photo-draft';
import { deleteUploadedPhoto, uploadVenuePhoto } from '@/lib/venue-drafts';
import type { VenueImage } from '@/lib/venues';

/**
 * The Add a space gallery while it is being built. Unlike Edit listing, a
 * photo uploads the moment it is added — the draft saves itself, so there is
 * no Save button to wait for — and each tile shows its own progress, keeps
 * its place while it uploads, and can be retried if it fails.
 *
 * Held by the page rather than the photo step, so moving to another step
 * never interrupts an upload.
 */
export type Tile = {
  key: string;
  /** Local file, for the preview while uploading and to retry. */
  uri: string | null;
  status: 'uploading' | 'failed' | 'done';
  progress: number;
  image: VenueImage | null;
  error: string | null;
};

/** JPG, PNG and WebP, judged by type when the platform says, else by name. */
const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

export function fileProblem(file: PickedFile): string | null {
  const type = file.mimeType?.toLowerCase() ?? '';
  const name = file.fileName ?? '';
  const ok = type ? ACCEPTED.includes(type) : !name || EXTENSIONS.test(name);
  if (!ok) return `${name || 'That file'} isn’t a JPG, PNG or WebP photo.`;
  if (typeof file.fileSize === 'number' && file.fileSize > MAX_ORIGINAL_BYTES) {
    return `${name || 'That photo'} is larger than 25 MB.`;
  }
  return null;
}

let counter = 0;
const nextKey = () => `new:${(counter += 1)}`;

function fromImages(images: readonly VenueImage[]): Tile[] {
  return images.map((image) => ({
    key: image.kind === 'upload' ? image.path : 'reference',
    uri: null,
    status: 'done',
    progress: 1,
    image,
    error: null,
  }));
}

export function usePhotoUploads(uid: string, venueId: string, initial: readonly VenueImage[]) {
  const [tiles, setTiles] = useState<Tile[]>(() => fromImages(initial));
  // Read by async callbacks, which outlive the render that started them. Kept
  // in step by update(), the only way the tiles change.
  const tilesRef = useRef(tiles);
  const update = useCallback((change: (current: Tile[]) => Tile[]) => {
    const next = change(tilesRef.current);
    tilesRef.current = next;
    setTiles(next);
  }, []);

  const patch = useCallback((key: string, change: Partial<Tile>) => {
    update((current) => current.map((tile) => (tile.key === key ? { ...tile, ...change } : tile)));
  }, [update]);

  const start = useCallback(
    (key: string, uri: string) => {
      patch(key, { status: 'uploading', progress: 0, error: null });
      uploadVenuePhoto(uid, venueId, uri, (progress) => patch(key, { progress })).then(
        (image) => {
          // Removed while uploading: the file is no longer wanted.
          if (!tilesRef.current.some((tile) => tile.key === key)) {
            void deleteUploadedPhoto(image);
            return;
          }
          patch(key, { status: 'done', progress: 1, image });
        },
        (error: unknown) =>
          patch(key, {
            status: 'failed',
            error: error instanceof Error ? error.message : 'The upload didn’t finish.',
          }),
      );
    },
    [patch, uid, venueId],
  );

  /** Adds what fits and starts uploading it; returns anything to tell the host. */
  const add = useCallback(
    (files: readonly PickedFile[]): string | null => {
      const problems = files.map(fileProblem).filter((p): p is string => p !== null);
      const usable = files.filter((file) => fileProblem(file) === null);
      const room = Math.max(0, MAX_PHOTOS - tilesRef.current.length);
      const added = usable.slice(0, room).map((file) => ({ key: nextKey(), uri: file.uri }));
      if (added.length > 0) {
        update((current) => [
          ...current,
          ...added.map(({ key, uri }) => ({
            key,
            uri,
            status: 'uploading' as const,
            progress: 0,
            image: null,
            error: null,
          })),
        ]);
        for (const { key, uri } of added) start(key, uri);
      }
      if (usable.length > room) {
        problems.push(
          `A venue can have ${MAX_PHOTOS} photos, so ${usable.length - room} weren’t added.`,
        );
      }
      return problems.length > 0 ? problems.join(' ') : null;
    },
    [start, update],
  );

  const retry = useCallback(
    (key: string) => {
      const tile = tilesRef.current.find((t) => t.key === key);
      if (tile?.uri) start(key, tile.uri);
    },
    [start],
  );

  const remove = useCallback((index: number) => {
    const tile = tilesRef.current[index];
    if (tile?.image) void deleteUploadedPhoto(tile.image);
    update((current) => removePhoto(current, index));
  }, [update]);

  const replace = useCallback(
    (index: number, file: PickedFile): string | null => {
      const problem = fileProblem(file);
      if (problem) return problem;
      const old = tilesRef.current[index];
      if (!old) return null;
      if (old.image) void deleteUploadedPhoto(old.image);
      const key = nextKey();
      update((current) =>
        current.map((tile, i) =>
          i === index
            ? { key, uri: file.uri, status: 'uploading', progress: 0, image: null, error: null }
            : tile,
        ),
      );
      start(key, file.uri);
      return null;
    },
    [start, update],
  );

  const cover = useCallback((index: number) => update((c) => makeCover(c, index)), [update]);
  const move = useCallback(
    (index: number, by: -1 | 1) => update((c) => movePhoto(c, index, by)),
    [update],
  );

  /** The finished photos, in gallery order: what the draft saves. */
  const photos = useMemo(
    () => tiles.flatMap((tile) => (tile.status === 'done' && tile.image ? [tile.image] : [])),
    [tiles],
  );
  const uploading = tiles.filter((tile) => tile.status === 'uploading').length;
  const failed = tiles.filter((tile) => tile.status === 'failed').length;

  return { tiles, photos, uploading, failed, add, retry, remove, replace, cover, move };
}

export type PhotoUploads = ReturnType<typeof usePhotoUploads>;
