import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { IMAGE, SYNC } from './config';
import { clearFilePath, listOldSynced } from './db';

const DIR = `${FileSystem.documentDirectory}captures/`;

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
}

/**
 * Compress straight from the picked file in ONE pass (no extra copy), and only
 * resize when the photo is wider than MAX_WIDTH (never upscale a small photo).
 * If compression fails for any reason, keep the original instead.
 * Either way the final file is in permanent app storage before we return.
 */
export async function savePhotoFile(
  id: string,
  sourceUri: string,
  width?: number
): Promise<string> {
  await ensureDir();
  const dest = `${DIR}${id}.jpg`;

  try {
    const actions: ImageManipulator.Action[] =
      width && width <= IMAGE.MAX_WIDTH ? [] : [{ resize: { width: IMAGE.MAX_WIDTH } }];
    const out = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: IMAGE.QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    await FileSystem.moveAsync({ from: out.uri, to: dest });
  } catch {
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
  }
  return dest;
}

/** Mocked recording: a tiny placeholder file.  */
export async function saveMockVoiceFile(id: string): Promise<string> {
  await ensureDir();
  const dest = `${DIR}${id}.m4a`;
  await FileSystem.writeAsStringAsync(dest, `MOCK_VOICE_NOTE_${id}_${Date.now()}`);
  return dest;
}

/** Synced rows stay (history), but their local file is deleted after a safety window. */
export async function cleanupOldFiles(): Promise<void> {
  const old = await listOldSynced(Date.now() - SYNC.CLEANUP_AFTER_MS);
  for (const item of old) {
    await FileSystem.deleteAsync(item.filePath, { idempotent: true });
    await clearFilePath(item.id);
  }
}