/** Official WeChat download pages and latest-version detection. */

/** The GitHub repository whose latest release tracks client updates. */
export const releaseRepo = "yuluod/wechat-mac-multi-instance";

export interface ReleaseInfo {
  version: string;
  url: string;
}

/** Parses the `latest release` API payload; empty version when none is usable. */
export function parseRelease(body: string): ReleaseInfo {
  try {
    const data = JSON.parse(body) as { tag_name?: unknown; html_url?: unknown };
    if (typeof data.tag_name !== "string" || typeof data.html_url !== "string") {
      return { version: "", url: "" };
    }
    const match = /^v?(\d+(?:\.\d+)*)$/.exec(data.tag_name.trim());
    if (!match) return { version: "", url: "" };
    return { version: match[1], url: data.html_url };
  } catch {
    return { version: "", url: "" };
  }
}

/** The latest published client release; `null` when the lookup fails, empty version when none is published yet. */
export async function fetchLatestRelease(): Promise<ReleaseInfo | null> {
  try {
    const response = await fetch(`https://api.github.com/repos/${releaseRepo}/releases/latest`);
    if (response.status === 404) return { version: "", url: "" };
    if (!response.ok) return null;
    return parseRelease(await response.text());
  } catch {
    return null;
  }
}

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
