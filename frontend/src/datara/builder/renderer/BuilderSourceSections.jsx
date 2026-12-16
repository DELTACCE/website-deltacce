import React from 'react';
import { Award, Calendar, Clock, ExternalLink, Image as ImageIcon, MapPin, Music, ShieldCheck, Sparkles, User, Users } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import GalleryGrid from '../../components/GalleryGrid';
import LoadingState from '../../components/LoadingState';
import PartnerCard from '../../components/PartnerCard';
import ScheduleList from '../../components/ScheduleList';
import { EventCalendarLinks } from '../../integration';
import { formatEventDateLabel, formatEventTimeLabel } from '../../selectors/events';
import {
  useArtists,
  useAwards,
  useGallery,
  usePartners,
  useSchedule,
} from '../../hooks/useDataraData';
import { useLightbox } from '../../hooks/useLightbox';
import Lightbox from '../../integration/Lightbox';
import { safeExternalUrl } from '../../utils/url';
import { formatISTDate, formatISTTime } from '../../utils/datetime';
import { BuilderSectionHeader } from './BuilderSectionPrimitives';

export function EventDetailsSection({ section, event }) {
  const data = section?.section_data || {};
  const layout = section?.layout_config || {};
  const useSource = section?.source_config?.mode !== 'custom';

  const dateLabel =
    data.dateLabel || (useSource && event ? formatEventDateLabel(event) : null);
  const timeLabel =
    data.timeLabel ||
    (useSource && event ? formatEventTimeLabel(event) : null);
  const venue = data.venue || (useSource ? event?.venue : null);
  const eligibility = data.eligibility || (useSource ? event?.eligibility : null);
  const teamSize = data.teamSize || null;
  const extraFacts = Array.isArray(data.extraFacts) ? data.extraFacts : [];

  const cards = [
    dateLabel && dateLabel !== 'TBD' && { label: 'Date', value: dateLabel, icon: Calendar },
    timeLabel && {
      label: 'Time',
      value: /\(IST\)/i.test(timeLabel) ? timeLabel : `${timeLabel} (IST)`,
      icon: Clock,
    },
    venue && { label: 'Venue', value: venue, icon: MapPin },
    eligibility && { label: 'Eligibility', value: eligibility, icon: ShieldCheck },
    teamSize && { label: 'Team Size', value: teamSize, icon: Users },
    ...extraFacts
      .filter((f) => f?.label && f?.value)
      .map((f) => ({ label: f.label, value: f.value, icon: Sparkles })),
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {cards.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={`${item.label}-${item.value}`}
                data-testid="event-detail-card"
                className="rounded-2xl border border-[#48116D]/15 bg-white p-5"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#48116D]">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="mt-1 font-semibold text-[#171717] break-words">
                  {item.value}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="Event Details To Be Announced"
          description="Date, time, and venue information will appear once confirmed."
        />
      )}
      {layout.showCalendarLinks !== false && event?.slug && (
        <EventCalendarLinks slug={event.slug} />
      )}
    </div>
  );
}

export function ScheduleSection({ section, event }) {
  const filterByEvent = section?.source_config?.filterByEvent !== false;
  const targetEventId =
    section?.source_config?.eventId || (filterByEvent ? event?.id : undefined);
  const { groups, isEmpty, emptyMessage, status, error, reload } = useSchedule({
    eventId: targetEventId,
  });

  const isCustom = section?.source_config?.mode === 'custom';
  const customEntries = Array.isArray(section?.section_data?.entries)
    ? section.section_data.entries
    : [];

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {isCustom ? (
        customEntries.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="Schedule Coming Soon"
            description="Programme timings will be published shortly."
          />
        ) : (
          <div className="space-y-3">
            {customEntries.map((entry, idx) => (
              <div key={`${entry.title}-${idx}`} className="datara-card bg-white p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="datara-display text-lg font-extrabold text-[#5B1E84]">
                    {entry.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.dateLabel && (
                      <span className="datara-mono-label border border-[#48116D]/25 bg-[#F4EFF8] px-2.5 py-0.5 text-xs font-bold text-[#48116D]">
                        {entry.dateLabel}
                      </span>
                    )}
                    {entry.timeLabel && (
                      <span className="datara-mono-label border border-[#14091E] bg-[#F5E11B] px-2.5 py-0.5 text-xs font-extrabold text-[#14091E]">
                        {entry.timeLabel}
                      </span>
                    )}
                  </div>
                </div>
                {entry.description && (
                  <p className="text-sm text-[#574864] whitespace-pre-line">{entry.description}</p>
                )}
                {(entry.venue || entry.speaker) && (
                  <p className="text-xs font-semibold text-[#E61C7A]">
                    {[entry.speaker, entry.venue].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : status === 'loading' ? (
        <LoadingState message="Loading schedule..." />
      ) : status === 'error' ? (
        <ErrorState
          title="Unable to load schedule"
          message={error?.message || 'Unable to load schedule records.'}
          onRetry={reload}
        />
      ) : isEmpty ? (
        <EmptyState icon={Calendar} title="Schedule Pending" description={emptyMessage} />
      ) : (
        <ScheduleList groups={groups} />
      )}
    </div>
  );
}

const SOCIAL_LABELS = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  spotify: 'Spotify',
  x: 'X',
  website: 'Website',
};

function formatArtistWindow(artist) {
  const start = formatISTTime(artist.performanceStartAt);
  const end = formatISTTime(artist.performanceEndAt);
  if (start && end) return `${start} – ${end} (IST)`;
  if (start) return `${start} (IST)`;
  return null;
}

export function ArtistsSection({ section, event }) {
  const { artists, status, error, reload } = useArtists({ eventId: event?.id || null });
  const isCustom = section?.source_config?.mode === 'custom';
  const customArtists = Array.isArray(section?.section_data?.artists)
    ? section.section_data.artists
    : [];

  const renderedArtists = isCustom
    ? customArtists.map((a, idx) => ({
        id: a.id || `custom-artist-${idx}`,
        name: a.name || a.stageName || 'Artist',
        stageName: a.stageName || a.name || '',
        genreOrRole: a.genreOrRole || a.role || '',
        bio: a.bio || '',
        venue: a.venue || '',
        isHeadliner: Boolean(a.isHeadliner),
        photoUrl: safeExternalUrl(a.photoUrl),
        photoAlt: a.photoAlt || '',
        bannerUrl: safeExternalUrl(a.bannerUrl),
        bannerAlt: a.bannerAlt || '',
        customDateLabel: a.dateLabel || '',
        customTimeLabel: a.timeLabel || '',
        socialLinks: a.socialLinks || {},
      }))
    : artists;

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {!isCustom && status === 'loading' ? (
        <LoadingState message="Loading artists..." />
      ) : !isCustom && status === 'error' ? (
        <ErrorState
          title="Unable to load artists"
          message={error?.message || 'Could not load performing artists.'}
          onRetry={reload}
        />
      ) : renderedArtists.length === 0 ? (
        <EmptyState
          icon={Music}
          title="Artist Lineup Coming Soon"
          description="Performing artists will appear here once published."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {renderedArtists.map((artist) => {
            const name = artist.stageName || artist.name;
            const win = artist.customTimeLabel || formatArtistWindow(artist);
            const dateText =
              artist.customDateLabel ||
              (artist.performanceStartAt ? formatISTDate(artist.performanceStartAt) : null);
            const socialEntries = Object.entries(artist.socialLinks || {}).filter(
              ([k, url]) => SOCIAL_LABELS[k] && safeExternalUrl(url)
            );
            return (
              <article
                key={artist.id}
                className={`datara-card min-w-0 overflow-hidden bg-white flex flex-col ${
                  artist.isHeadliner ? 'border-[#D81B81] ring-2 ring-[#F5E11B]' : ''
                }`}
              >
                {artist.bannerUrl && (
                  <div className="aspect-video w-full overflow-hidden border-b border-[#48116D]/12 bg-[#14091E]">
                    <img
                      src={artist.bannerUrl}
                      alt={artist.bannerAlt || `${name} stage banner`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-4 p-6">
                  {artist.photoUrl && (
                    <div className="mx-auto flex aspect-[3/4] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-xl border border-[#48116D]/15 bg-[#F3EEF8]">
                      <img
                        src={artist.photoUrl}
                        alt={artist.photoAlt || `${name} photo`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {artist.isHeadliner && (
                        <span className="datara-mono-label inline-flex items-center gap-1 border-2 border-[#14091E] bg-[#F5E11B] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#14091E]">
                          Headliner
                        </span>
                      )}
                      {artist.genreOrRole && (
                        <span className="datara-mono-label border border-[#48116D]/25 bg-[#F4EFF8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#48116D]">
                          {artist.genreOrRole}
                        </span>
                      )}
                    </div>
                    <h3 className="datara-display text-2xl font-extrabold text-[#14091E]">
                      {name}
                    </h3>
                    {artist.bio && (
                      <p className="text-sm text-[#574864] whitespace-pre-line">{artist.bio}</p>
                    )}
                    {(dateText || win || artist.venue) && (
                      <p className="text-xs font-semibold text-[#5B1E84]">
                        {[dateText, win, artist.venue].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {socialEntries.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {socialEntries.map(([k, url]) => (
                          <a
                            key={k}
                            href={safeExternalUrl(url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[#14091E] bg-[#FAF7FD] px-2.5 py-1 text-xs font-bold text-[#5B1E84] hover:bg-[#5B1E84] hover:text-white"
                          >
                            {SOCIAL_LABELS[k]}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AwardsSection({ section }) {
  const { categories, status, error, reload } = useAwards();
  const isCustom = section?.source_config?.mode === 'custom';
  const customCategories = Array.isArray(section?.section_data?.categories)
    ? section.section_data.categories
    : [];

  const renderedCategories = isCustom
    ? customCategories.map((cat, idx) => ({
        id: cat.id || `custom-cat-${idx}`,
        name: cat.name || 'Award Category',
        slug: cat.slug || '',
        description: cat.description || '',
        badgeUrl: safeExternalUrl(cat.badgeUrl),
        badgeAlt: cat.badgeAlt || '',
        awardees: Array.isArray(cat.awardees) ? cat.awardees : [],
      }))
    : categories;

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {!isCustom && status === 'loading' ? (
        <LoadingState message="Loading award categories..." />
      ) : !isCustom && status === 'error' ? (
        <ErrorState
          title="Unable to load award categories"
          message={error?.message || 'Unable to load published awards.'}
          onRetry={reload}
        />
      ) : renderedCategories.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Award Categories Coming Soon"
          description="Award categories and honourees will be published here once confirmed."
        />
      ) : (
        <div className="flex flex-wrap items-stretch justify-center gap-5">
          {renderedCategories.map((category) => (
            <article
              key={category.id || category.slug || category.name}
              aria-label={category.name}
              className="w-full sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)] rounded-2xl border border-[#48116D]/15 bg-white p-6 flex flex-col gap-3"
            >
              {category.badgeUrl ? (
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-[#48116D]/15 bg-[#EAE5F0]/40 p-1">
                  <img
                    src={category.badgeUrl}
                    alt={category.badgeAlt || `${category.name} badge`}
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE5F0] text-[#48116D]">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <h3 className="text-lg font-extrabold text-[#171717]">{category.name}</h3>
              {category.description && (
                <p className="text-sm text-[#574864] leading-relaxed">{category.description}</p>
              )}
              {Array.isArray(category.awardees) && category.awardees.length > 0 && (
                <div className="pt-3 border-t border-[#48116D]/12 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B1E84]">
                    Honourees
                  </p>
                  {category.awardees.map((aw) => (
                    <div
                      key={aw.id || aw.name}
                      data-testid="award-honouree-box"
                      className="rounded-lg bg-[#FAF7FD] p-2.5 text-xs"
                    >
                      <p className="font-bold text-[#14091E]">{aw.name}</p>
                      {(aw.designationOrRole || aw.organization) && (
                        <p className="text-[#574864]">
                          {[aw.designationOrRole, aw.organization].filter(Boolean).join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function AwardeesSection({ section }) {
  const { categories, status, error, reload } = useAwards();
  const isCustom = section?.source_config?.mode === 'custom';
  const customAwardees = Array.isArray(section?.section_data?.awardees)
    ? section.section_data.awardees
    : [];

  const awardees = isCustom
    ? customAwardees.map((aw, idx) => ({
        id: aw.id || `custom-awardee-${idx}`,
        name: aw.name || 'Honouree',
        categoryName: aw.categoryName || aw.category || 'Award Recipient',
        designationOrRole: aw.designationOrRole || aw.role || '',
        organization: aw.organization || '',
        achievementSummary: aw.achievementSummary || aw.bio || '',
        photoUrl: safeExternalUrl(aw.photoUrl),
        photoAlt: aw.photoAlt || '',
      }))
    : categories.flatMap((cat) =>
        (cat.awardees || []).map((aw) => ({ ...aw, categoryName: cat.name }))
      );

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {!isCustom && status === 'loading' ? (
        <LoadingState message="Loading awardees..." />
      ) : !isCustom && status === 'error' ? (
        <ErrorState
          title="Unable to load awardees"
          message={error?.message || 'Unable to load published awardees.'}
          onRetry={reload}
        />
      ) : awardees.length === 0 ? (
        <EmptyState
          icon={User}
          title="Awardees To Be Announced"
          description="Award recipients will appear here once announced."
        />
      ) : (
        <div className="flex flex-wrap items-stretch justify-center gap-6">
          {awardees.map((aw) => (
            <article
              key={aw.id || aw.name}
              className="datara-card w-full sm:w-[calc((100%_-_1.5rem)/2)] lg:w-[calc((100%_-_3rem)/3)] bg-white p-5 flex flex-col gap-3"
            >
              {aw.photoUrl && (
                <div className="mx-auto aspect-[3/4] w-full max-w-[200px] overflow-hidden rounded-xl border border-[#48116D]/15 bg-[#F3EEF8]">
                  <img
                    src={aw.photoUrl}
                    alt={aw.photoAlt || aw.name}
                    className="h-full w-full object-contain"
                  />
                </div>
              )}
              <span className="datara-mono-label self-start border border-[#14091E] bg-[#F5E11B] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#14091E]">
                {aw.categoryName}
              </span>
              <h3 className="datara-display text-lg font-extrabold text-[#14091E]">{aw.name}</h3>
              {(aw.designationOrRole || aw.organization) && (
                <p className="text-xs font-semibold text-[#5B1E84]">
                  {[aw.designationOrRole, aw.organization].filter(Boolean).join(' · ')}
                </p>
              )}
              {(aw.achievementSummary || aw.bio) && (
                <p className="text-sm text-[#574864]">{aw.achievementSummary || aw.bio}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function GallerySection({ section, event }) {
  const isCustom = section?.source_config?.mode === 'custom';
  const filterByEvent = section?.source_config?.filterByEvent !== false;
  const { images, status, error, reload } = useGallery();
  const customImages = Array.isArray(section?.section_data?.images)
    ? section.section_data.images
        .map((img, idx) => ({
          id: img.id || `custom-img-${idx}`,
          url: safeExternalUrl(img.url),
          alt: img.alt || img.title || `Gallery image ${idx + 1}`,
          title: img.title || img.caption || `Highlight ${idx + 1}`,
          caption: img.caption || '',
        }))
        .filter((img) => Boolean(img.url))
    : [];

  const filteredImages = isCustom
    ? customImages
    : filterByEvent && event?.id
    ? images.filter((img) => {
        const imgEventId = img.event_id ?? img.source?.event_id;
        return !imgEventId || imgEventId === event.id;
      })
    : images;
  const lightbox = useLightbox(filteredImages);

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {!isCustom && status === 'loading' ? (
        <LoadingState message="Loading gallery..." />
      ) : !isCustom && status === 'error' ? (
        <ErrorState
          title="Unable to load gallery"
          message={error?.message || 'Unable to load gallery media.'}
          onRetry={reload}
        />
      ) : filteredImages.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="Gallery Coming Soon"
          description="Photos and highlights will appear here once published."
        />
      ) : (
        <>
          <GalleryGrid images={filteredImages} onOpen={lightbox.open} />
          {lightbox.current && (
            <Lightbox
              image={lightbox.current}
              onClose={lightbox.close}
              onPrev={lightbox.prev}
              onNext={lightbox.next}
              canStep={lightbox.count > 1}
            />
          )}
        </>
      )}
    </div>
  );
}

export function PartnersSection({ section }) {
  const { partners, status, error, reload } = usePartners();
  const isCustom = section?.source_config?.mode === 'custom';
  const customPartners = Array.isArray(section?.section_data?.partners)
    ? section.section_data.partners
    : [];

  const renderedPartners = isCustom
    ? customPartners.map((p, idx) => ({
        id: p.id || `custom-partner-${idx}`,
        name: p.name || 'Partner',
        logoUrl: safeExternalUrl(p.logoUrl),
        category: p.category || p.tier || 'Partner',
        websiteUrl: safeExternalUrl(p.websiteUrl),
      }))
    : partners;

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {!isCustom && status === 'loading' ? (
        <LoadingState message="Loading partners..." />
      ) : !isCustom && status === 'error' ? (
        <ErrorState
          title="Unable to load partners"
          message={error?.message || 'Unable to load sponsors and partners.'}
          onRetry={reload}
        />
      ) : renderedPartners.length === 0 ? (
        <EmptyState
          title="Partners To Be Announced"
          description="Official sponsors and partners will appear here once announced."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {renderedPartners.map((partner) => (
            <PartnerCard key={partner.id || partner.name} partner={partner} />
          ))}
        </div>
      )}
    </div>
  );
}
