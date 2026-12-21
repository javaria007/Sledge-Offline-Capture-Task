import * as ImagePicker from 'expo-image-picker';
import { insertCapture, manualRetry, notify } from './db';
import { saveMockVoiceFile, savePhotoFile } from './storage';
import { runSync } from './sync';
import { CaptureType } from './types';

const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/* How many captures are being saved right now (photo copy/compress takes a moment).
 * The UI shows a "Saving..." card while this is above zero. */
let saving = 0;
export const getSaving = (): number => saving;

/**
 * Order matters: file on disk -> row in SQLite -> only then the network.
 * Nothing is uploaded before the capture is safely stored.
 */
async function save(type: CaptureType, makeFile: (id: string) => Promise<string>) {
  saving += 1;
  notify();
  try {
    const id = newId();
    const filePath = await makeFile(id);
    await insertCapture({ id, type, filePath, createdAt: Date.now() });
  } finally {
    saving -= 1;
    notify();
  }
  runSync(); // fire and forget; does nothing if offline
}

export async function capturePhoto(): Promise<void> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Camera permission denied');
  const res = await ImagePicker.launchCameraAsync({ quality: 1, exif: false });
  if (res.canceled) return;
  const { uri, width } = res.assets[0];
  await save('photo', (id) => savePhotoFile(id, uri, width));
}

export async function pickPhoto(): Promise<void> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 1,
    exif: false,
  });
  if (res.canceled) return;
  const { uri, width } = res.assets[0];
  await save('photo', (id) => savePhotoFile(id, uri, width));
}

export async function createMockVoiceNote(): Promise<void> {
  await save('voice', (id) => saveMockVoiceFile(id));
}

export async function retryCapture(id: string): Promise<void> {
  await manualRetry(id);
  runSync();
}