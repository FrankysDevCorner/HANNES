import { RELEASE } from './release-info.js';
export const CURRENT_VERSION = RELEASE.version;
export const UPDATE_KEY = 'hannes-update-check-v1';
const API = 'https://api.github.com/repos/FrankysDevCorner/HANNES/releases/latest';
export function updatesEnabled() { try { return localStorage.getItem(UPDATE_KEY) !== 'false'; } catch { return true; } }
export function isNewer(tag, current = CURRENT_VERSION) {
  const parse = s => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(s)?.slice(1).map(Number);
  const a = parse(tag), b = parse(current);
  if (!a || !b) return false;
  for (let i=0;i<3;i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}
export async function checkForUpdate({fetcher = globalThis.fetch, enabled = updatesEnabled, timeout = 3000} = {}) {
  if (!enabled()) return null;
  const controller = new AbortController();
  let timer;
  try {
    const request = async () => {
      const response = await fetcher(API, {signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer', redirect:'error'});
      if (!response.ok) return null;
      const release = await response.json();
      if (!enabled() || release.draft || release.prerelease) return null;
      // A stable release supersedes its own release candidate.
      const finalForCandidate = /^RC[1-9]\d*$/.test(RELEASE.channel) &&
        [CURRENT_VERSION, 'v' + CURRENT_VERSION].includes(release.tag_name);
      if (!finalForCandidate && !isNewer(release.tag_name)) return null;
      return {version:release.tag_name, url:'https://github.com/FrankysDevCorner/HANNES/releases/tag/'+encodeURIComponent(release.tag_name)};
    };
    return await Promise.race([request(), new Promise(resolve => {timer=setTimeout(()=>{controller.abort(); resolve(null);},timeout);})]);
  } catch { return null; } finally { clearTimeout(timer); }
}
