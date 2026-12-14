'use client';

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

/**
 * Plain HLS player for reviewing a delivered version (self-hosted renditions or the studio's link).
 * hls.js comes first: the playlist lives on the API and its segments on the playback Worker, and the native HLS player
 * newer desktop Chrome reports through canPlayType refuses a playlist whose segments sit on another origin when the
 * <video> has no CORS mode (checked on Chrome 158). The native player is only the fallback where Media Source
 * Extensions are missing (Safari on iPhone).
 */
export function HlsPreview({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState<{ src: string } | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (Hls.isSupported()) {
      const hls = new Hls();
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) setFailed({ src });
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      return () => hls.destroy();
    }
    if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = src;
  }, [src]);

  return (
    <div className="space-y-1">
      <video ref={videoRef} controls playsInline className="w-full aspect-video rounded-xl bg-black" />
      {failed?.src === src && <p className="text-[11px] text-destructive">Không phát được link video này. Hãy kiểm tra link Hãng phim gửi.</p>}
    </div>
  );
}
