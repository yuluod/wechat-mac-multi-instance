import { setColorScheme, signal, Storage } from "nsh";

export type Appearance = "system" | "light" | "dark";

export interface Settings {
  appearance: Appearance;
  autoCheckUpdate: boolean;
}

const STORAGE_KEY = "settings";

export const settings = signal<Settings>({ appearance: "system", autoCheckUpdate: true });

export async function loadSettings() {
  try {
    const raw = await Storage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const next: Settings = {
      appearance: parsed.appearance === "light" || parsed.appearance === "dark" ? parsed.appearance : "system",
      autoCheckUpdate: parsed.autoCheckUpdate !== false,
    };
    settings.set(next);
    setColorScheme(next.appearance);
  } catch {}
}

export function updateSettings(patch: Partial<Settings>) {
  const next = { ...settings(), ...patch };
  settings.set(next);
  if (patch.appearance) setColorScheme(next.appearance);
  void Storage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

void loadSettings();
