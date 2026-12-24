/**
 * Turns whatever YouTube address someone pastes — a watch link, a youtu.be
 * share link, a Shorts link, an embed link or a bare video id — into the
 * privacy-enhanced embed: no cookies until the viewer presses play, and no
 * related videos from other channels at the end. Null for anything else, so a
 * mistyped setting hides the video rather than embedding some other page.
 */
const ID = /^[A-Za-z0-9_-]{11}$/;

export function youTubeEmbedUrl(raw: string | null | undefined): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return null;
  if (ID.test(value)) return `https://www.youtube-nocookie.com/embed/${value}?rel=0`;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^(www\.|m\.)/, '');
  const parts = url.pathname.split('/').filter(Boolean);

  let id: string | null = null;
  if (host === 'youtu.be') id = parts[0] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = url.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v'].includes(parts[0] ?? '')) id = parts[1] ?? null;
  }
  return id && ID.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
}
