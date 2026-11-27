import { getDocumentAsync } from 'expo-document-picker';

export async function openBackup() {
  const result = await getDocumentAsync({ type: '*/*', multiple: false, base64: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.file && asset.file.size > 20_000_000) throw new Error('Select an HGGS backup smaller than 20 MB.');
  const text = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text();
  return { name: asset.name, text };
}

export async function shareFile(name: string, content: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function takePhoto(): Promise<string | undefined> {
  throw new Error('Use the Android app to save an item photo.');
}
