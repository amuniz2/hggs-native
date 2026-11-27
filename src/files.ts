import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

export async function openBackup() {
  const result = await File.pickFileAsync();
  if (result.canceled) return null;
  //const file = new File();
  if (result.result.size > 20_000_000) throw new Error('Select an HGGS backup smaller than 20 MB.');
  return { name: result.result.name, text: result.result.textSync() };
}

export async function shareFile(name: string, content: string, mimeType: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Share HGGS backup' });
}

export async function takePhoto() {
  if (!(await requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access to take a photo.');
  const result = await launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 });
  if (result.canceled) return undefined;
  const source = new File(result.assets[0].uri);
  const directory = new Directory(Paths.document, 'pantry-photos');
  directory.create({ idempotent: true });
  const next = new File(directory, `${Date.now()}-${source.name}`);
  source.copy(next);
  return next.uri;
}
