import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, RefreshCw } from 'lucide-react';
import { useEvents } from '../hooks/useDataraData';
import { buildRoadmapItems, ROADMAP_MAX_ITEMS } from '../utils/roadmap';
import { EVENT_STATUS } from '../utils/eventStatus';

const LOADING_PLACEHOLDERS = [0, 1, 2];

const STATUS_FLAP = {
  [EVENT_STATUS.COMPLETED]: { text: 'DEPARTED', mod: 'ok' },
  [EVENT_STATUS.LIVE]: { text: 'BOARDING', mod: 'go' },
  [EVENT_STATUS.UPCOMING]: { text: 'SCHEDULED', mod: 'next' },
};

/**
 * Split-flap cell: the full label stays readable for assistive tech and for
 * text matching, while the visible glyphs render as departure-board flaps.
 */
function Flap({ text, className = '' }) {
  const words = String(text || '').split(' ').filter(Boolean);
  return (
    <div className={`fl ${className}`}>
      <span className="sr-only">{text}</span>
      <span className="fl-chars" aria-hidden="true">
        {words.map((word, wordIndex) => (
          <span className="w" key={`${word}-${wordIndex}`}>
            {word.split('').map((char, charIndex) => (
              <span className="c" key={`${char}-${charIndex}`}>
                {char}
              </span>
            ))}
          </span>
        ))}
      </span>
    </div>
  );
}

function Row({ item }) {
  const flap = STATUS_FLAP[item.status] || STATUS_FLAP[EVENT_STATUS.UPCOMING];
  const highlight = /main day|hacknsky/i.test(item.title || '');
  const note = item.timeLabel || 'TIME TBA';

  const content = (
    <>
      <Flap text={item.shortDate} className="date" />
      <Flap text={item.title} className="ev" />
      <Flap text={note} className="nt" />
      <Flap text={flap.text} className={`st ${flap.mod}`} />
    </>
  );

  return (
    <div className={`row${highlight ? ' hi' : ''}`}>
      {item.route ? (
        <Link
          to={item.route}
          className="row-link"
          aria-label={`${item.title} - ${item.shortDate}`}
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}

/**
 * Dynamic Festival Roadmap as a station departure board.
 * Reads published dated events through `useEvents()` so it stays in sync with
 * `/datara/schedule`.
 */
export default function RoadmapContainer({ maxItems = ROADMAP_MAX_ITEMS }) {
  const { events, status, reload } = useEvents();

  const items = useMemo(
    () => buildRoadmapItems(events, new Date(), maxItems),
    [events, maxItems]
  );

  if (status === 'loading') {
    return (
      <div className="board" role="status" aria-busy="true" aria-label="Festival Roadmap">
        <span className="sr-only">Loading festival roadmap...</span>
        <div className="board-top">
          <b>▲ DATARA ’27 Station</b>
          <span className="live">Asia/Kolkata</span>
        </div>
        <div className="board-rows">
          {LOADING_PLACEHOLDERS.map((slot) => (
            <div className="row" key={slot} aria-hidden="true">
              <span className="skeleton" />
              <span className="skeleton wide" />
              <span className="skeleton" />
              <span className="skeleton short" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="board" role="region" aria-label="Festival Roadmap">
        <div className="board-top">
          <b>▲ DATARA ’27 Station</b>
          <span>Board offline</span>
        </div>
        <div className="board-message" role="status">
          <p>Unable to load festival dates right now.</p>
          {typeof reload === 'function' && (
            <button type="button" onClick={reload} className="board-retry">
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="board" role="region" aria-label="Festival Roadmap">
        <div className="board-top">
          <b>▲ DATARA ’27 Station</b>
          <span>Scheduled soon</span>
        </div>
        <div className="board-message">
          <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Schedule will be announced soon</p>
        </div>
      </div>
    );
  }

  return (
    <div className="board" role="region" aria-label="Festival Roadmap">
      <div className="board-top">
        <b>▲ DATARA ’27 Station</b>
        <span className="live">Asia/Kolkata</span>
      </div>
      <div className="cols" aria-hidden="true">
        <span>Date</span>
        <span>Departure</span>
        <span>Gate / note</span>
        <span>Status</span>
      </div>
      <div className="board-rows">
        {items.map((item) => (
          <Row key={item.id || item.title} item={item} />
        ))}
      </div>
      <div className="board-foot">
        <span>Departed · Boarding · Scheduled</span>
        <span>Times and venues marked TBA will be announced</span>
      </div>
    </div>
  );
}
