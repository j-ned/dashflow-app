import { describe, it, expect, beforeAll } from 'vitest';
import { encryptFile, decryptFile } from './file-crypto';
import { encryptBufferWithKey } from './crypto.store';
import { BlobBindingError } from './entity-crypto';

const ROW_A = '11111111-1111-4111-8111-111111111111';
const ROW_B = '22222222-2222-4222-8222-222222222222';

function legacyDfe1Plaintext(mime: string, content: Uint8Array): Uint8Array<ArrayBuffer> {
  const mimeBytes = new TextEncoder().encode(mime);
  const out = new Uint8Array(4 + 1 + mimeBytes.length + content.length);
  out.set([0x44, 0x46, 0x45, 0x31], 0);
  out[4] = mimeBytes.length;
  out.set(mimeBytes, 5);
  out.set(content, 5 + mimeBytes.length);
  return out;
}

describe('file-crypto', () => {
  let key: CryptoKey;

  beforeAll(async () => {
    key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
      'encrypt',
      'decrypt',
    ]);
  });

  it('given un PDF, when encryptFile, then le blob envoyé est un octet-stream sans magic-bytes PDF', async () => {
    const file = new File([new TextEncoder().encode('%PDF-1.4 hello')], 'a.pdf', {
      type: 'application/pdf',
    });

    const encrypted = await encryptFile(file, key, ROW_A);
    const bytes = new Uint8Array(await encrypted.arrayBuffer());

    expect(encrypted.type).toBe('application/octet-stream');
    expect(new TextDecoder().decode(bytes)).not.toContain('%PDF');
  });

  it('given un fichier chiffré, when decryptFile, then contenu ET MIME d’origine restitués (fallback ignoré)', async () => {
    const content = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const file = new File([content], 'scan.png', { type: 'image/png' });

    const encrypted = await encryptFile(file, key, ROW_A);
    const decrypted = await decryptFile(encrypted, key, 'application/pdf', ROW_A);

    expect(decrypted.type).toBe('image/png');
    expect(new Uint8Array(await decrypted.arrayBuffer())).toEqual(content);
  });

  it('given un fichier sans type, when roundtrip, then le MIME de secours est utilisé', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'x', { type: '' });

    const decrypted = await decryptFile(
      await encryptFile(file, key, ROW_A),
      key,
      'application/pdf',
      ROW_A,
    );

    expect(decrypted.type).toBe('application/pdf');
    expect(decrypted.size).toBe(3);
  });

  it('given un blob chiffré sans en-tête (ancien format), when decryptFile, then contenu brut + MIME de secours', async () => {
    const raw = new Uint8Array([9, 8, 7, 6, 5]);
    const legacy = new Blob([await encryptBufferWithKey(raw.buffer, key)]);

    const decrypted = await decryptFile(legacy, key, 'image/jpeg', ROW_A);

    expect(decrypted.type).toBe('image/jpeg');
    expect(new Uint8Array(await decrypted.arrayBuffer())).toEqual(raw);
  });

  it('given une mauvaise clé, when decryptFile, then rejette (AES-GCM authentifié)', async () => {
    const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
      'encrypt',
      'decrypt',
    ]);
    const encrypted = await encryptFile(new File([new Uint8Array([1])], 'a.pdf'), key, ROW_A);

    await expect(decryptFile(encrypted, other, 'application/pdf', ROW_A)).rejects.toBeDefined();
  });

  it('given un fichier chiffré pour la ligne A, when servi pour la ligne B, then refusé (fichiers échangés)', async () => {
    const encrypted = await encryptFile(
      new File([new Uint8Array([1, 2, 3])], 'ordonnance.pdf', { type: 'application/pdf' }),
      key,
      ROW_A,
    );

    await expect(decryptFile(encrypted, key, 'application/pdf', ROW_B)).rejects.toBeInstanceOf(
      BlobBindingError,
    );
  });

  it('given un fichier lié à sa ligne, when on retire son en-tête de format, then refusé (pas de rétrogradation)', async () => {
    const encrypted = await encryptFile(
      new File([new Uint8Array([1, 2, 3])], 'a.pdf', { type: 'application/pdf' }),
      key,
      ROW_A,
    );
    const stripped = new Blob([(await encrypted.arrayBuffer()).slice(4)]);

    await expect(decryptFile(stripped, key, 'application/pdf', ROW_A)).rejects.toBeDefined();
  });

  it('given un fichier au format DFE1 (avant le lien à la ligne), when decryptFile, then contenu et MIME restitués', async () => {
    const content = new Uint8Array([7, 7, 7]);
    const plaintext = legacyDfe1Plaintext('image/png', content);
    const legacy = new Blob([await encryptBufferWithKey(plaintext.buffer, key)]);

    const decrypted = await decryptFile(legacy, key, 'application/pdf', ROW_A);

    expect(decrypted.type).toBe('image/png');
    expect(new Uint8Array(await decrypted.arrayBuffer())).toEqual(content);
  });
});
