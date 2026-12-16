import React from 'react';
import { Calendar, Clock, ExternalLink, MapPin, Music, Sparkles } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import EventHeroBanner from '../components/EventHeroBanner';
import LoadingState from '../components/LoadingState';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeading from '../components/SectionHeading';
import { useArtists } from '../hooks/useDataraData';
import { EventCalendarLinks, EventStatusBadge, PublishedEventGate } from '../integration';
import { formatISTDate, formatISTTime } from '../utils/datetime';

const DEFAULT_PROSHOW_SUBTITLE =
  "Live musical performance celebrating creativity, entertainment and the vibrant spirit of DATARA '27.";

const SOCIAL_LABELS = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  spotify: 'Spotify',
  x: 'X',
  website: 'Website',
};

function formatEventDate(liveEvent) {
  if (liveEvent.date_label && liveEvent.date_label.trim()) {
    return liveEvent.date_label.trim();
  }
  const formatted = formatISTDate(liveEvent.startsAt || liveEvent.start_date);
  return formatted || 'To Be Announced';
}

function formatIstRange(startValue, endValue, fallbackLabel) {
  const start = formatISTTime(startValue);
  const end = formatISTTime(endValue);
  if (start && end) return `${start} – ${end} (IST)`;
  if (start) return `${start} (IST)`;
  if (fallbackLabel && String(fallbackLabel).trim()) {
    const clean = String(fallbackLabel).trim();
    return /\(IST\)/i.test(clean) ? clean : `${clean} (IST)`;
  }
  return 'To Be Announced';
}

function ArtistCard({ artist, fallbackVenue }) {
  const displayName = artist.stageName || artist.name;
  const secondaryName =
    artist.stageName && artist.name && artist.stageName !== artist.name ? artist.name : null;
  const scheduleDisplay = formatIstRange(
    artist.performanceStartAt,
    artist.performanceEndAt,
    artist.performance_time
  );
  const stageVenue = artist.venue || fallbackVenue || null;
  const socialEntries = Object.entries(artist.socialLinks || {}).filter(
    ([key, url]) => SOCIAL_LABELS[key] && url
  );

  return (
    <article
      className={`datara-card overflow-hidden bg-white flex flex-col ${
        artist.isHeadliner ? 'border-[#D81B81] ring-2 ring-[#F5E11B]' : ''
      }`}
    >
      {artist.bannerUrl && (
        <div
          data-testid="artist-stage-banner"
          className="aspect-video w-full overflow-hidden border-b border-[#48116D]/12 bg-[#14091E]"
        >
          <img
            src={artist.bannerUrl}
            alt={artist.bannerAlt || `${displayName} stage banner`}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-6">
        {artist.photoUrl ? (
          <div
            data-testid="artist-photo-frame"
            className="mx-auto flex aspect-[3/4] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-xl border border-[#48116D]/15 bg-[#F3EEF8]"
          >
            <img
              src={artist.photoUrl}
              alt={artist.photoAlt || `${displayName} photo`}
              className="h-full w-full object-contain"
            />
          </div>
        ) : (
          !artist.bannerUrl && (
            <div
              aria-hidden="true"
              data-testid="artist-fallback-frame"
              className="mx-auto flex aspect-[3/4] w-full max-w-[200px] items-center justify-center rounded-xl border border-[#48116D]/15 bg-[#EAE5F0]/60 text-[#48116D]"
            >
              <Music className="h-10 w-10" />
            </div>
          )
        )}

        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {artist.isHeadliner && (
              <span className="datara-mono-label inline-flex items-center gap-1 border-2 border-[#14091E] bg-[#F5E11B] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#14091E]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Headliner
              </span>
            )}
            {artist.genreOrRole && (
              <span className="datara-mono-label inline-block border border-[#48116D]/25 bg-[#F4EFF8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#48116D]">
                {artist.genreOrRole}
              </span>
            )}
          </div>

          <h3 className="datara-display text-2xl font-extrabold text-[#14091E] break-words">
            {displayName}
          </h3>
          {secondaryName && (
            <p className="text-sm font-medium text-[#574864] break-words">{secondaryName}</p>
          )}
        </div>

        {artist.bio && (
          <p className="text-sm leading-relaxed text-[#574864] whitespace-pre-line break-words">
            {artist.bio}
          </p>
        )}

        <div className="mt-auto space-y-2 border-t border-[#48116D]/12 pt-4 text-sm text-[#171717]">
          {scheduleDisplay !== 'To Be Announced' && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#D81B81]" aria-hidden="true" />
              <span className="font-medium">{scheduleDisplay}</span>
            </div>
          )}
          {stageVenue && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#48116D]" aria-hidden="true" />
              <span className="font-medium">{stageVenue}</span>
            </div>
          )}
        </div>

        {socialEntries.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {socialEntries.map(([key, url]) => (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="datara-mono-label inline-flex items-center gap-1.5 border border-[#14091E] bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#14091E] transition-colors hover:bg-[#48116D] hover:text-white"
              >
                {SOCIAL_LABELS[key]}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function ProShowContent({ liveEvent }) {
  const title = liveEvent.title || 'Pro Show';
  const heroSubtitle = liveEvent.short_description || DEFAULT_PROSHOW_SUBTITLE;
  const dateDisplay = formatEventDate(liveEvent);
  const timeDisplay = formatIstRange(
    liveEvent.startsAt || liveEvent.start_date,
    liveEvent.endsAt || liveEvent.end_date,
    liveEvent.start_time_label
  );
  const venueDisplay = liveEvent.venue || 'To Be Announced';
  const headerMetaParts = [
    dateDisplay !== 'To Be Announced' ? dateDisplay : null,
    timeDisplay !== 'To Be Announced' ? timeDisplay : null,
  ].filter(Boolean);

  const fullDescription =
    liveEvent.description && liveEvent.description !== liveEvent.short_description
      ? liveEvent.description
      : null;

  const { artists, status: artistsStatus, reload: reloadArtists } = useArtists({
    eventId: liveEvent.id,
  });

  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-12">
        <header className="space-y-8">
          <div className="flex flex-wrap items-center gap-3">
            <EventStatusBadge slug="proshow" />
            {headerMetaParts.length > 0 && (
              <span className="text-xs font-bold uppercase tracking-wider text-[#D81B81]">
                {headerMetaParts.join(' · ')}
              </span>
            )}
          </div>

          <SectionHeading as="h1" title={title} subtitle={heroSubtitle} />

          <EventHeroBanner event={liveEvent} title={title} />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#48116D]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Date</span>
              </div>
              <div className="mt-1 font-semibold text-[#171717]">{dateDisplay}</div>
            </div>
            <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#48116D]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Time</span>
              </div>
              <div className="mt-1 font-semibold text-[#171717]">{timeDisplay}</div>
            </div>
            <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#48116D]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Venue</span>
              </div>
              <div className="mt-1 font-semibold text-[#171717]">{venueDisplay}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <EventCalendarLinks slug="proshow" />
            {liveEvent.registrationLink && (
              <PrimaryButton
                href={liveEvent.registrationLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Book / Register
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
            )}
          </div>
        </header>

        {(fullDescription || liveEvent.additional_details) && (
          <section aria-labelledby="proshow-about-heading" className="datara-card bg-white p-6 sm:p-8 space-y-5">
            <h2
              id="proshow-about-heading"
              className="datara-display text-2xl font-extrabold text-[#14091E]"
            >
              About {title}
            </h2>
            {fullDescription && (
              <p className="text-base leading-relaxed text-[#574864] whitespace-pre-line">
                {fullDescription}
              </p>
            )}
            {liveEvent.additional_details && (
              <div className="border-t border-[#48116D]/15 pt-4">
                <h3 className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#48116D] mb-2">
                  Additional Details
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
                  {liveEvent.additional_details}
                </p>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="proshow-lineup-heading" className="space-y-6">
          <div className="space-y-1">
            <p className="datara-mono-label text-xs font-extrabold uppercase tracking-[0.18em] text-[#E61C7A]">
              Live Performance
            </p>
            <h2
              id="proshow-lineup-heading"
              className="datara-display text-2xl sm:text-3xl font-extrabold text-[#14091E]"
            >
              Artist Lineup
            </h2>
          </div>

          {artistsStatus === 'loading' && (
            <LoadingState message="Loading artist lineup..." />
          )}

          {artistsStatus === 'error' && (
            <ErrorState
              title="Unable to load artist lineup"
              message="We could not load performer details right now. Please try again."
              onRetry={reloadArtists}
            />
          )}

          {artistsStatus === 'ready' && artists.length === 0 && (
            <EmptyState
              icon={Music}
              title="Artist Lineup & Access Details: To Be Announced"
              description="Official artist announcement and entry instructions will be published here once confirmed."
            />
          )}

          {artistsStatus === 'ready' && artists.length > 0 && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {artists.map((artist) => (
                <ArtistCard
                  key={artist.id}
                  artist={artist}
                  fallbackVenue={liveEvent.venue}
                />
              ))}
            </div>
          )}
        </section>
      </section>
    </DataraLayout>
  );
}

export default function ProShow() {
  return (
    <PublishedEventGate slug="proshow">
      {(liveEvent) => <ProShowContent liveEvent={liveEvent} />}
    </PublishedEventGate>
  );
}
