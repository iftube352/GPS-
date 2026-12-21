export interface ExtractedVideoInfo {
  thumbnailDataUrl: string;
  durationLabel?: string;
}

function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Extracts a real JPEG thumbnail frame directly from a video Blob, File, URL, or data URL
 * using an offscreen HTMLVideoElement + Canvas. Never falls back to external stock URLs.
 */
export async function extractVideoThumbnailFromSource(
  source: string | Blob | File,
  maxWidth = 480
): Promise<ExtractedVideoInfo> {
  if (typeof document === 'undefined') {
    return { thumbnailDataUrl: '' };
  }

  let objectUrlToRevoke: string | null = null;
  let videoSrc = '';

  if (typeof source === 'string') {
    videoSrc = source.trim();
  } else if (source instanceof Blob) {
    objectUrlToRevoke = URL.createObjectURL(source);
    videoSrc = objectUrlToRevoke;
  }

  if (!videoSrc) {
    return { thumbnailDataUrl: '' };
  }

  return new Promise<ExtractedVideoInfo>((resolve) => {
    const video = document.createElement('video');
    let settled = false;

    const cleanup = () => {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore cleanup errors
      }
      if (objectUrlToRevoke) {
        try {
          URL.revokeObjectURL(objectUrlToRevoke);
        } catch {
          // ignore
        }
      }
    };

    const finish = (result: ExtractedVideoInfo) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      cleanup();
      resolve(result);
    };

    const captureCurrentFrame = (): string => {
      const vw = video.videoWidth || 480;
      const vh = video.videoHeight || 270;
      if (vw <= 0 || vh <= 0) return '';
      const scale = Math.min(1, maxWidth / vw);
      const cw = Math.max(120, Math.round(vw * scale));
      const ch = Math.max(68, Math.round(vh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(video, 0, 0, cw, ch);
      try {
        return canvas.toDataURL('image/jpeg', 0.82);
      } catch {
        return '';
      }
    };

    const timeoutId = window.setTimeout(() => {
      const snap = captureCurrentFrame();
      finish({
        thumbnailDataUrl: snap,
        durationLabel: formatDurationSeconds(video.duration),
      });
    }, 4500);

    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
      const targetTime = Math.min(0.8, Math.max(0.05, dur * 0.2));
      try {
        video.currentTime = targetTime;
      } catch {
        // fallback if seeking fails before data
      }
    };

    video.onseeked = () => {
      const snap = captureCurrentFrame();
      finish({
        thumbnailDataUrl: snap,
        durationLabel: formatDurationSeconds(video.duration),
      });
    };

    video.onloadeddata = () => {
      // If seeked hasn't fired quickly on short/unindexed clips, grab frame safely after brief delay
      window.setTimeout(() => {
        if (settled) return;
        const snap = captureCurrentFrame();
        if (snap) {
          finish({
            thumbnailDataUrl: snap,
            durationLabel: formatDurationSeconds(video.duration),
          });
        }
      }, 650);
    };

    video.onerror = () => {
      finish({ thumbnailDataUrl: '' });
    };

    video.src = videoSrc;
    try {
      video.load();
    } catch {
      // ignore
    }
  });
}

export async function extractVideoThumbnailDataUrl(
  source: string | Blob | File,
  maxWidth = 480
): Promise<string> {
  const info = await extractVideoThumbnailFromSource(source, maxWidth);
  return info.thumbnailDataUrl;
}
