import { memo } from 'react';
import { webVideo } from '../../utils/webVideo.js';
import { WebVideoPicture } from '../common/WebVideo.jsx';
import { hasMedia, hasSlideText, itemName, kindOf } from './itemKinds.js';

/** Bigger type for short text, smaller for long, as on the big screen. */
function textSize(text = '') {
  if (text.length < 45) return 'is-short';
  if (text.length < 110) return 'is-medium';
  return text.length < 220 ? 'is-long' : 'is-longest';
}

/**
 * One item as the big screen shows it. Everything is sized from the slide's own
 * width, so the same drawing is both the thumbnail and the page being edited.
 *
 * With `onChange` the words can be typed on the slide itself. `media` and
 * `frame` replace the picture and the game with something more than a drawing.
 */
function Slide({ item, number, onChange, media, frame }) {
  const { type, isSlide } = item;
  const showsMedia = hasMedia(type);
  const showsText = hasSlideText(item);
  const fills = type === 'image-slide' || (item.fullscreenMedia && (showsMedia || frame));
  const Icon = kindOf(item).icon;

  const picture = showsMedia && (media || <SlideMedia item={item} Icon={Icon} />);
  if (fills) return <div className="slide is-filled">{picture || frame}</div>;

  const title = (
    <SlideText
      className={`slide-text ${textSize(item.text)}`}
      label={isSlide ? 'Title' : 'Question'}
      placeholder={isSlide ? 'Click to write a title' : 'Click to write your question'}
      value={item.text}
      onChange={onChange && ((text) => onChange({ text }))}
    />
  );

  if (isSlide) {
    return (
      <div className="slide is-title">
        {title}
        {(onChange || item.body) && (
          <SlideText
            className="slide-body"
            label="Text under the title"
            placeholder="Click to add more text"
            value={item.body}
            onChange={onChange && ((body) => onChange({ body }))}
          />
        )}
      </div>
    );
  }

  return (
    <div className="slide">
      <div className="slide-board">
        <span className="slide-tag">
          {item.tiebreaker ? 'Tiebreaker' : `Question ${number}`}
          {item.roundName && <small>{item.roundName}</small>}
        </span>
        <div className={`slide-main ${showsMedia && showsText ? 'is-split' : ''}`}>
          {type === 'html'
            ? frame || (
                <div className="slide-game">
                  <Icon aria-hidden="true" />
                  <span className={textSize(itemName(item))}>{itemName(item)}</span>
                </div>
              )
            : showsText && title}
          {picture}
        </div>
      </div>
    </div>
  );
}

function SlideText({ className, label, placeholder, value, onChange }) {
  if (!onChange) return <p className={className}>{value || ' '}</p>;
  return (
    <textarea
      className={className}
      aria-label={label}
      placeholder={placeholder}
      rows={Math.max(1, Math.ceil((value || '').length / 30))}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function SlideMedia({ item, Icon }) {
  if (!item.mediaData) {
    return (
      <span className="slide-media is-empty">
        <Icon aria-hidden="true" />
      </span>
    );
  }
  const onTheWeb = item.type.startsWith('video') && webVideo(item.mediaData);
  if (onTheWeb) return <WebVideoPicture video={onTheWeb} className="slide-media" />;
  return item.type.startsWith('video') ? (
    <video className="slide-media" src={item.mediaData} preload="metadata" muted />
  ) : (
    <img
      className="slide-media"
      src={item.mediaData}
      alt=""
      draggable={false}
      style={{ objectFit: item.imageFit }}
    />
  );
}

export default memo(Slide);
