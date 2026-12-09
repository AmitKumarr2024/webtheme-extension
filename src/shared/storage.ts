import type { StorageSchema } from "./types";

type StorageKey = keyof StorageSchema;

function storageError(
  operation: "read" | "write" | "remove",
  key: StorageKey,
  cause: unknown,
): Error {
  const detail = cause instanceof Error ? `: ${cause.message}` : "";
  return new Error(`Failed to ${operation} storage key "${key}"${detail}`, {
    cause,
  });
}

export async function getStoredValue<K extends StorageKey>(
  key: K,
): Promise<StorageSchema[K] | undefined> {
  try {
    const values = await chrome.storage.local.get(key);
    return values[key] as StorageSchema[K] | undefined;
  } catch (error) {
    throw storageError("read", key, error);
  }
}

export async function setStoredValue<K extends StorageKey>(
  key: K,
  value: StorageSchema[K],
): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch (error) {
    throw storageError("write", key, error);
  }
}

export async function removeStoredValue(key: StorageKey): Promise<void> {
  try {
    await chrome.storage.local.remove(key);
  } catch (error) {
    throw storageError("remove", key, error);
  }
}
