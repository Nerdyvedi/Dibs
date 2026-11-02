import { SaveFormat, ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';

import { app } from '@/lib/firebase';

/** Listing photos are shown in a 4:3 frame, so crop to it while picking. */
const ASPECT: [number, number] = [4, 3];

/**
 * Widest we store. A phone photo is often 3000px and several megabytes; at the
 * size these are displayed, 1200px is indistinguishable and uploads in a
 * fraction of the time on a café's wifi.
 */
const MAX_WIDTH = 1200;
const QUALITY = 0.8;

export type PickedPhoto = { uri: string };

/** Opens the system library picker. Returns null if the person backs out. */
export async function pickPhotoFromLibrary(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Dibs needs access to your photos to add one.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: ASPECT,
    quality: 1,
  });

  return result.canceled ? null : { uri: result.assets[0].uri };
}

/**
 * Opens the library for a photograph of artwork.
 *
 * Deliberately without the 4:3 crop the listing picker applies. A room
 * can be framed to a shape; a painting cannot. Forcing a portrait
 * canvas into a landscape box at selection time destroys the thing
 * being sold, and no amount of fitting it on screen afterwards gets it
 * back.
 */
export async function pickArtworkFromLibrary(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Dibs needs access to your photos to add one.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
  });

  return result.canceled ? null : { uri: result.assets[0].uri };
}

/**
 * Opens the library allowing several photos at once.
 *
 * Cropping is mutually exclusive with multiple selection, so this path gives
 * up the 4:3 crop. For a gallery that is the right trade: a host adding four
 * photos of their back room should not have to crop each one, and the frames
 * cover-fit anyway.
 */
export async function pickPhotosFromLibrary(limit = 10): Promise<PickedPhoto[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Dibs needs access to your photos to add one.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
  });

  return result.canceled ? [] : result.assets.map((asset) => ({ uri: asset.uri }));
}

/** Opens the camera. Not available on web, where the picker covers both. */
export async function takePhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Dibs needs access to your camera to take a photo.');
  }

  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: ASPECT,
    quality: 1,
  });

  return result.canceled ? null : { uri: result.assets[0].uri };
}

/** Resizes and re-encodes before upload. */
async function compress(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri).resize({ width: MAX_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  return saved.uri;
}

/**
 * Uploads someone's profile portrait and returns its download URL.
 *
 * A fixed filename, unlike listing and event photos: a person has one face,
 * and replacing it should not leave the old one in the bucket.
 */
export async function uploadAvatar(uid: string, localUri: string): Promise<string> {
  const compressed = await compress(localUri);

  const response = await fetch(compressed);
  const blob = await response.blob();

  const storageRef = ref(getStorage(app), `users/${uid}/avatar.jpg`);
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });

  return getDownloadURL(storageRef);
}

/**
 * Uploads a photo of an event this person ran, and returns its download URL.
 *
 * Keyed by timestamp rather than overwriting a fixed name, since these
 * accumulate into a gallery rather than replacing one another.
 */
export async function uploadEventPhoto(uid: string, localUri: string): Promise<string> {
  const compressed = await compress(localUri);

  const response = await fetch(compressed);
  const blob = await response.blob();

  const storageRef = ref(getStorage(app), `users/${uid}/events/${Date.now()}.jpg`);
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });

  return getDownloadURL(storageRef);
}

/**
 * Uploads a listing's cover photo and returns its public download URL.
 *
 * The owner's uid is part of the storage path so the storage rules can
 * authorize on the uid alone, without reading the space document from
 * Firestore to find out who owns it.
 */
export async function uploadSpacePhoto(
  spaceId: string,
  ownerId: string,
  localUri: string,
): Promise<string> {
  const compressed = await compress(localUri);

  // Works on native and web: fetch resolves file:// and blob: URIs alike.
  const response = await fetch(compressed);
  const blob = await response.blob();

  // Unique per upload: a listing holds a gallery now, so a fixed name would
  // mean each new photo overwrote the last.
  const storageRef = ref(getStorage(app), `spaces/${ownerId}/${spaceId}/${Date.now()}.jpg`);
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });

  return getDownloadURL(storageRef);
}

/**
 * Uploads a photo of a work up for auction.
 *
 * Same shape as a listing photo, and the artist's uid is in the path for
 * the same reason: the storage rules can then authorize on the uid alone
 * without reading the lot out of Firestore to find out whose it is.
 */
export async function uploadLotPhoto(
  lotId: string,
  artistId: string,
  localUri: string,
): Promise<string> {
  const compressed = await compress(localUri);

  const response = await fetch(compressed);
  const blob = await response.blob();

  const storageRef = ref(getStorage(app), `lots/${artistId}/${lotId}/${Date.now()}.jpg`);
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });

  return getDownloadURL(storageRef);
}
