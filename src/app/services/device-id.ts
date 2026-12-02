/**
 * Stable per-browser-installation id, generated once and kept in localStorage.
 * Not security-sensitive - just an installation identifier (plan §5.1), used
 * as the upsert key for a push token registration.
 */
const STORAGE_KEY = 'cargosetu_device_id';

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = (crypto?.randomUUID?.() as string) || `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    // localStorage unavailable (private mode, etc.) - fall back to a session-only id.
    return `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
