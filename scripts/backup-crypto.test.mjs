import assert from "node:assert/strict";
import test from "node:test";
import { decryptBackupData, encryptBackupData } from "./backup-crypto.mjs";

const key = "a".repeat(64);

test("encrypted database snapshots round-trip with AES-256-GCM", () => {
  const cleartext = Buffer.from("snapshot fixture");
  const encrypted = encryptBackupData(cleartext, key);
  assert.notDeepEqual(encrypted, cleartext);
  assert.deepEqual(decryptBackupData(encrypted, key), cleartext);
});

test("encrypted snapshot rejects tampering and an incorrect key", () => {
  const encrypted = encryptBackupData(Buffer.from("private snapshot"), key);
  const altered = Buffer.from(encrypted);
  altered[altered.length - 1] ^= 1;
  assert.throws(() => decryptBackupData(altered, key));
  assert.throws(() => decryptBackupData(encrypted, "b".repeat(64)));
});

test("encrypted snapshot rejects unknown or truncated formats", () => {
  assert.throws(() => decryptBackupData(Buffer.from("not a snapshot"), key));
  assert.throws(() => encryptBackupData(Buffer.from("data"), "invalid"));
});
