import { Play } from 'lucide-react';

/** A YouTube or Vimeo video, playing. Only the big screen does this, so it is heard once. */
export function WebVideoPlayer({ video, className }) {
  return (
    <iframe
      className={className}
      title={`${video.site} video`}
      src={video.player}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

/** The same video everywhere else: its picture, and where it plays. */
export function WebVideoPicture({ video, className = '' }) {
  return (
    <span className={`web-video ${className}`}>
      {video.picture && <img src={video.picture} alt="" draggable={false} />}
      <span>
        <Play aria-hidden="true" /> {video.site}
      </span>
    </span>
  );
}
