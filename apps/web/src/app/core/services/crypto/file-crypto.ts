import { encryptBufferWithKey, decryptBufferWithKey } from './crypto.store';
import { BlobBindingError } from './entity-crypto';

// Contenu chiffré d'un fichier (avant AES-GCM) :
//   "DFE1" (4 octets) · longueur du MIME (1 octet) · MIME d'origine (UTF-8) · octets du fichier
// Le MIME d'origine voyage DANS le chiffré : le serveur ne voit qu'un `application/octet-stream`
// et ne stocke aucune métadonnée en clair sur la nature du document (ordonnance, fiche de paie...).
//
// Blob envoyé : "DFE2" (4 octets, en clair) · iv ‖ chiffré, avec l'id de la ligne en données
// associées. Un fichier déplacé sur une autre ligne ne se déchiffre plus. Sans ce préfixe, le blob
// date d'avant ce lien et se lit sans données associées.
const FORMAT_MAGIC = new Uint8Array([0x44, 0x46, 0x45, 0x31]); // "DFE1"
const BOUND_MAGIC = new Uint8Array([0x44, 0x46, 0x45, 0x32]); // "DFE2"
const MIME_MAX_BYTES = 255;

export const fileAad = (rowId: string): string => `dashflow:file:${rowId}`;

export async function encryptFile(file: File, key: CryptoKey, rowId: string): Promise<Blob> {
  const data = new Uint8Array(await file.arrayBuffer());
  const mime = new TextEncoder().encode(file.type).slice(0, MIME_MAX_BYTES);

  const plaintext = new Uint8Array(FORMAT_MAGIC.length + 1 + mime.length + data.length);
  plaintext.set(FORMAT_MAGIC, 0);
  plaintext[FORMAT_MAGIC.length] = mime.length;
  plaintext.set(mime, FORMAT_MAGIC.length + 1);
  plaintext.set(data, FORMAT_MAGIC.length + 1 + mime.length);

  const encrypted = await encryptBufferWithKey(plaintext.buffer, key, fileAad(rowId));
  return new Blob([BOUND_MAGIC, encrypted], { type: 'application/octet-stream' });
}

/**
 * Déchiffre le fichier de la ligne `rowId` et restitue son MIME d'origine (embarqué dans le chiffré).
 * `fallbackMimeType` ne sert qu'aux blobs antérieurs au format "DFE1" (sans en-tête).
 */
export async function decryptFile(
  encryptedBlob: Blob,
  key: CryptoKey,
  fallbackMimeType: string,
  rowId: string,
): Promise<Blob> {
  const data = new Uint8Array(await encryptedBlob.arrayBuffer());
  const decrypted = startsWith(data, BOUND_MAGIC)
    ? await decryptBound(data.slice(BOUND_MAGIC.length).buffer, key, rowId)
    : new Uint8Array(await decryptBufferWithKey(data.buffer, key));

  if (!startsWith(decrypted, FORMAT_MAGIC) || decrypted.length < FORMAT_MAGIC.length + 1) {
    return new Blob([decrypted], { type: fallbackMimeType });
  }

  const mimeLength = decrypted[FORMAT_MAGIC.length] ?? 0;
  const mimeStart = FORMAT_MAGIC.length + 1;
  const mime = new TextDecoder().decode(decrypted.slice(mimeStart, mimeStart + mimeLength));
  const content = decrypted.slice(mimeStart + mimeLength);
  return new Blob([content], { type: mime || fallbackMimeType });
}

async function decryptBound(
  data: ArrayBuffer,
  key: CryptoKey,
  rowId: string,
): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await decryptBufferWithKey(data, key, fileAad(rowId)));
  } catch (cause) {
    // Clé fausse, ou fichier déplacé sur une autre ligne : dans les deux cas on refuse.
    throw new BlobBindingError(`Fichier illisible pour la ligne ${rowId}`, { cause });
  }
}

function startsWith(bytes: Uint8Array, magic: Uint8Array): boolean {
  return bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b);
}
