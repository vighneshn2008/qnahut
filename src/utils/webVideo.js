/** Videos on YouTube and Vimeo, which only play in a player of their own. */

/** Seconds from "90", "90s" or "1m30s". */
function secondsOf(text) {
  if (/^\d+s?$/.test(text || '')) return parseInt(text, 10);
  const [, hours, minutes, seconds] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(text || '') || [];
  return Number(hours || 0) * 3600 + Number(minutes || 0) * 60 + Number(seconds || 0);
}

function urlOf(link) {
  try {
    return new URL(link);
  } catch {
    return null;
  }
}

/** The player and picture for a YouTube or Vimeo link, or null for anything else. */
export function webVideo(link) {
  if (typeof link !== 'string' || !/^https?:\/\//i.test(link)) return null;
  const url = urlOf(link);
  if (!url) return null;
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const { pathname, searchParams, hash } = url;

  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const id =
      host === 'youtu.be'
        ? pathname.slice(1)
        : searchParams.get('v') || /^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(pathname)?.[1];
    if (!/^[\w-]{11}$/.test(id || '')) return null;
    const start = secondsOf(searchParams.get('t') || searchParams.get('start'));
    const end = secondsOf(searchParams.get('end'));
    return {
      site: 'YouTube',
      picture: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      player: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${start ? `&start=${start}` : ''}${end ? `&end=${end}` : ''}`,
    };
  }

  if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
    const [, id, secret] = /\/(\d+)(?:\/([\da-f]+))?\/?$/.exec(pathname) || [];
    if (!id) return null;
    const key = secret || searchParams.get('h');
    const start = secondsOf(new URLSearchParams(hash.slice(1)).get('t'));
    return {
      site: 'Vimeo',
      picture: '',
      player: `https://player.vimeo.com/video/${id}?autoplay=1&title=0&byline=0&portrait=0${key ? `&h=${encodeURIComponent(key)}` : ''}${start ? `#t=${start}s` : ''}`,
    };
  }
  return null;
}
