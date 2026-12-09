/** Official WeChat download pages and latest-version detection. */

export const downloadPages: Record<string, string> = {
  macos: "https://mac.weixin.qq.com/",
  windows: "https://pc.weixin.qq.com/",
  linux: "https://linux.weixin.qq.com/",
};

/** The latest version advertised on the platform's official download page, or "". */
export function parseLatestVersion(platform: string, html: string): string {
  if (platform === "macos") {
    return /WeChatMac_(\d+(?:\.\d+)+)\.dmg/.exec(html)?.[1] ?? "";
  }
  if (platform === "windows") {
    return /WeChatWin_(\d+(?:\.\d+)+)\.exe/.exec(html)?.[1] ?? "";
  }
  if (platform === "linux") {
    return /main-section__bd-version[^>]*>\s*(\d+(?:\.\d+)+)/.exec(html)?.[1] ?? "";
  }
  return "";
}

/** Numeric prefix of a version string: `"4.2.1 (build 9)"` and `"4.2.1"` compare alike. */
function numericParts(version: string): number[] {
  const match = /^\d+(?:\.\d+)*/.exec(version.trim());
  if (!match) return [];
  return match[0].split(".").map((part) => parseInt(part, 10) || 0);
}

/** Negative when `a` is older, positive when newer, zero when equal; missing segments count as zero. */
export function compareVersions(a: string, b: string): number {
  const pa = numericParts(a);
  const pb = numericParts(b);
  const length = Math.max(pa.length, pb.length);
  for (let index = 0; index < length; index++) {
    const x = pa[index] ?? 0;
    const y = pb[index] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** Whether the official `latest` is ahead of the installed `current`. */
export function isNewerVersion(latest: string, current: string): boolean {
  if (!latest || !current) return false;
  return compareVersions(latest, current) > 0;
}

/** Downloads the platform's official page and reads the advertised version; "" when unavailable. */
export async function fetchLatestVersion(platform: string): Promise<string> {
  const page = downloadPages[platform];
  if (!page) return "";
  const response = await fetch(page);
  if (!response.ok) return "";
  return parseLatestVersion(platform, await response.text());
}
