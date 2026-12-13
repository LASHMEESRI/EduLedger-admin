export const DEFAULT_COURSE_VIDEO_URL =
  'https://youtu.be/XIR20HH8mNY?si=uk-uSveAObOHxv1i';
export const DEFAULT_COURSE_VIDEO_ID = 'XIR20HH8mNY';

/**
 * Extracts a YouTube video ID from standard share, watch, embed, shorts, or nocookie URLs.
 */
export function parseYouTubeVideoId(rawUrl?: string | null): string {
  const input = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!input) return '';

  // Allow direct 11-character video ID if supplied
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const parsed = new URL(input);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : '';
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v')?.trim() || '';
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
        return vParam;
      }

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')
      ) {
        const seg = parts[1];
        return /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : '';
      }
    }

    return '';
  } catch {
    return '';
  }
}

export function toYouTubeNoCookieEmbedUrl(videoId: string): string {
  const cleanId = parseYouTubeVideoId(videoId) || DEFAULT_COURSE_VIDEO_ID;
  return `https://www.youtube-nocookie.com/embed/${cleanId}?rel=0`;
}

export function isValidCourseVideoUrl(rawUrl?: string | null): boolean {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return true; // blank falls back to DEFAULT_COURSE_VIDEO_URL
  return Boolean(parseYouTubeVideoId(trimmed));
}

export function normalizeCourseVideo(rawUrl?: string | null): {
  videoUrl: string;
  videoId: string;
} {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    return {
      videoUrl: DEFAULT_COURSE_VIDEO_URL,
      videoId: DEFAULT_COURSE_VIDEO_ID,
    };
  }
  const parsedId = parseYouTubeVideoId(trimmed);
  return {
    videoUrl: trimmed,
    videoId: parsedId,
  };
}
