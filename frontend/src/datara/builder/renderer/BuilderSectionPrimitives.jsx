import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Calendar, Clock, ExternalLink, Lock, MapPin, Sparkles } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import LoadingState from '../../components/LoadingState';
import SectionHeading from '../../components/SectionHeading';
import { useArtists, useAwards, useGallery, usePartners, useSchedule, useTechnicalPreEvents } from '../../hooks/useDataraData';
import { safeExternalUrl } from '../../utils/url';
import { formatISTDate, formatISTTime } from '../../utils/datetime';

export function BuilderSectionHeader({ section, as = 'h2' }) {
  if (!section?.heading && !section?.eyebrow && !section?.subheading) return null;
  return (
    <SectionHeading
      as={as}
      eyebrow={section.eyebrow || undefined}
      title={section.heading || ''}
      subtitle={section.subheading || undefined}
    />
  );
}

export function MediaPreviewOrFallback({
  url,
  isStaged = false,
  alt,
  ratioClass = 'aspect-[16/9]',
  fit = 'contain',
  className = '',
}) {
  if (!url && isStaged) {
    return (
      <div
        className={`flex ${ratioClass} w-full flex-col items-center justify-center border border-[#D81B81]/30 bg-[#FAF7FD] px-4 py-6 text-center text-xs font-semibold text-[#5B1E84] ${className}`}
      >
        <Lock className="mb-1.5 h-5 w-5 text-[#E61C7A]" aria-hidden="true" />
        <span>Staged media pending promotion to public media.</span>
      </div>
    );
  }
  if (!url) return null;
  return (
    <div className={`overflow-hidden bg-[#F4EFF8] ${ratioClass} ${className}`}>
      <img
        src={url}
        alt={alt || ''}
        className={`h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
      />
    </div>
  );
}

export function ratioToClass(ratio) {
  switch (ratio) {
    case '16/9':
      return 'aspect-[16/9]';
    case '4/3':
      return 'aspect-[4/3]';
    case '3/4':
      return 'aspect-[3/4]';
    case '1/1':
      return 'aspect-square';
    default:
      return '';
  }
}

function getResponsiveCardWidthClass(columns = 3, isHorizontal = false) {
  if (isHorizontal) {
    return columns === 1 ? 'w-full' : 'w-full md:w-[calc((100%_-_1.5rem)/2)]';
  }
  switch (Number(columns)) {
    case 1:
      return 'w-full';
    case 2:
      return 'w-full sm:w-[calc((100%_-_1.5rem)/2)]';
    case 4:
      return 'w-full sm:w-[calc((100%_-_1.5rem)/2)] lg:w-[calc((100%_-_4.5rem)/4)]';
    case 3:
    default:
      return 'w-full sm:w-[calc((100%_-_1.5rem)/2)] lg:w-[calc((100%_-_3rem)/3)]';
  }
}

function sortCards(items, sortMode = 'manual') {
  const list = Array.isArray(items) ? items.slice() : [];
  if (sortMode === 'alphabetical') {
    return list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }
  if (sortMode === 'date_asc' || sortMode === 'date_desc') {
    const dir = sortMode === 'date_desc' ? -1 : 1;
    return list.sort((a, b) => {
      const da = a.item_date ? new Date(`${a.item_date}T${a.start_time || '00:00'}`).getTime() : null;
      const db = b.item_date ? new Date(`${b.item_date}T${b.start_time || '00:00'}`).getTime() : null;
      if (da !== null && db !== null && da !== db) return (da - db) * dir;
      if (da !== null) return -1;
      if (db !== null) return 1;
      return (a.display_order ?? 0) - (b.display_order ?? 0);
    });
  }
  return list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
}

function formatCardDate(item) {
  if (!item?.item_date) return null;
  const formatted = formatISTDate(`${item.item_date}T00:00:00+05:30`);
  return formatted ? formatted.replace(/^[A-Za-z]+,\s*/, '') : item.item_date;
}

function formatCardTime(item) {
  if (item?.timeDisplay) return item.timeDisplay;
  if (!item?.start_time) return null;
  const start = formatISTTime(`2026-01-01T${item.start_time.slice(0, 5)}:00+05:30`);
  const end = item?.end_time
    ? formatISTTime(`2026-01-01T${item.end_time.slice(0, 5)}:00+05:30`)
    : null;
  if (start && end) return `${start} – ${end} (IST)`;
  return start ? `${start} (IST)` : null;
}

function BuilderCardAction({ item, eventSlug, isPreview, onPreviewItemDetail, showAction }) {
  if (showAction === false) return null;
  const actionType = item?.action_type || 'none';
  if (actionType === 'none') return null;

  if (actionType === 'detail_page') {
    if (item.sourceRoute) {
      return (
        <Link
          to={item.sourceRoute}
          className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
        >
          {item.action_label || 'View Details'}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      );
    }

    if (!item.detail_page_enabled || !item.slug) return null;

    if (isPreview && typeof onPreviewItemDetail === 'function') {
      return (
        <button
          type="button"
          onClick={() => onPreviewItemDetail(item)}
          className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
        >
          {item.action_label || 'Preview Detail Page'}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </button>
      );
    }

    return (
      <Link
        to={`/datara/events/${eventSlug}/${item.slug}`}
        className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
      >
        {item.action_label || 'View Details'}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  if (actionType === 'section_link' && item.action_target_section_id) {
    const targetDomId = `section-${item.action_target_section_id}`;
    return (
      <a
        href={`#${targetDomId}`}
        onClick={(e) => {
          if (typeof document !== 'undefined') {
            const el = document.getElementById(targetDomId);
            if (el && typeof el.scrollIntoView === 'function') {
              e.preventDefault();
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
        }}
        className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
      >
        {item.action_label || 'Jump to Section'}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    );
  }

  if (actionType === 'external_url' || actionType === 'registration_url') {
    const safeUrl = safeExternalUrl(item.action_url);
    if (!safeUrl) return null;
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
      >
        {item.action_label || (actionType === 'registration_url' ? 'Register' : 'Open Link')}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    );
  }

  return null;
}

function BuilderCardItem({
  item,
  layoutConfig = {},
  eventSlug,
  isPreview,
  onPreviewItemDetail,
}) {
  const cardLayout = layoutConfig.cardLayout || 'poster';
  const imageRatio = ratioToClass(layoutConfig.imageRatio || '16/9');
  const imagePlacement = layoutConfig.imagePlacement || (cardLayout === 'horizontal' ? 'left' : 'top');
  const equalHeight = layoutConfig.equalHeight !== false;
  const showBadge = layoutConfig.showBadge !== false;
  const widthClass = getResponsiveCardWidthClass(
    layoutConfig.columns || 3,
    cardLayout === 'horizontal' || imagePlacement === 'left'
  );

  const dateLabel = item.dateDisplay || formatCardDate(item);
  const timeLabel = formatCardTime(item);
  const imgUrl = safeExternalUrl(item.imageUrl);
  const metaEntries = Object.entries(item.metadata || {}).filter(
    ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
  );

  const actionEl = (
    <BuilderCardAction
      item={item}
      eventSlug={eventSlug}
      isPreview={isPreview}
      onPreviewItemDetail={onPreviewItemDetail}
      showAction={layoutConfig.showAction}
    />
  );

  if (cardLayout === 'compact') {
    return (
      <article
        className={`datara-card ${widthClass} ${equalHeight ? 'self-stretch' : ''} flex flex-col justify-between bg-white p-5`}
      >
        <div className="space-y-2">
          {showBadge && item.badge && (
            <span className="datara-mono-label inline-block border border-[#14091E] bg-[#F5E11B] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#14091E]">
              {item.badge}
            </span>
          )}
          <h3 className="datara-display text-lg font-extrabold text-[#14091E] break-words">
            {item.title}
          </h3>
          {item.subtitle && (
            <p className="text-xs font-semibold text-[#5B1E84] break-words">{item.subtitle}</p>
          )}
          {item.short_description && (
            <p className="text-sm text-[#574864] break-words">{item.short_description}</p>
          )}
          {(dateLabel || timeLabel || item.venue) && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] font-semibold text-[#574864]">
              {dateLabel && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-[#E61C7A]" aria-hidden="true" />
                  {dateLabel}
                </span>
              )}
              {timeLabel && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[#E61C7A]" aria-hidden="true" />
                  {timeLabel}
                </span>
              )}
              {item.venue && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#E61C7A]" aria-hidden="true" />
                  {item.venue}
                </span>
              )}
            </div>
          )}
          {metaEntries.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {metaEntries.slice(0, 2).map(([k, v]) => (
                <span
                  key={k}
                  className="inline-block rounded border border-[#48116D]/20 bg-[#FAF7FD] px-1.5 py-0.5 text-[10px] font-semibold text-[#48116D]"
                >
                  {k}: {String(v)}
                </span>
              ))}
            </div>
          )}
        </div>
        {actionEl && <div className="pt-3 mt-3 border-t border-[#14091E]/10">{actionEl}</div>}
      </article>
    );
  }

  if (cardLayout === 'horizontal' || imagePlacement === 'left') {
    return (
      <article
        className={`datara-card ${widthClass} ${equalHeight ? 'self-stretch' : ''} flex flex-col sm:flex-row overflow-hidden bg-white`}
      >
        {(imgUrl || item.imageIsStaged) && (
          <div className="sm:w-2/5 shrink-0 border-b-2 sm:border-b-0 sm:border-r-2 border-[#14091E] bg-[#F4EFF8]">
            <MediaPreviewOrFallback
              url={imgUrl}
              isStaged={item.imageIsStaged}
              alt={item.image_alt || `${item.title} image`}
              ratioClass={imageRatio || 'h-full min-h-[160px]'}
              fit="cover"
            />
          </div>
        )}
        <div className="flex flex-1 flex-col justify-between p-5 gap-3">
          <div className="space-y-2">
            {showBadge && item.badge && (
              <span className="datara-mono-label inline-block border border-[#14091E] bg-[#E61C7A] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                {item.badge}
              </span>
            )}
            <h3 className="datara-display text-xl font-extrabold text-[#14091E] break-words">
              {item.title}
            </h3>
            {item.subtitle && (
              <p className="text-xs font-semibold text-[#5B1E84] break-words">{item.subtitle}</p>
            )}
            {item.short_description && (
              <p className="text-sm leading-relaxed text-[#574864] break-words">
                {item.short_description}
              </p>
            )}
            {(dateLabel || timeLabel || item.venue) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-semibold text-[#574864]">
                {dateLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#E61C7A]" aria-hidden="true" />
                    {dateLabel}
                  </span>
                )}
                {timeLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#E61C7A]" aria-hidden="true" />
                    {timeLabel}
                  </span>
                )}
                {item.venue && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#E61C7A]" aria-hidden="true" />
                    {item.venue}
                  </span>
                )}
              </div>
            )}
            {metaEntries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {metaEntries.slice(0, 4).map(([k, v]) => (
                  <span
                    key={k}
                    className="inline-block rounded border border-[#48116D]/20 bg-[#FAF7FD] px-2 py-0.5 text-[11px] font-semibold text-[#48116D]"
                  >
                    {k}: {String(v)}
                  </span>
                ))}
              </div>
            )}
          </div>
          {actionEl && <div className="pt-3 border-t border-[#14091E]/10">{actionEl}</div>}
        </div>
      </article>
    );
  }

  const isFeaturedStyle = cardLayout === 'featured';
  return (
    <article
      className={`datara-card group ${widthClass} ${
        equalHeight ? 'self-stretch' : ''
      } flex flex-col justify-between overflow-hidden bg-white ${
        isFeaturedStyle ? 'ring-2 ring-[#F5E11B]' : ''
      }`}
    >
      <div>
        {imagePlacement === 'background' && imgUrl ? (
          <div className="relative overflow-hidden border-b-2 border-[#14091E] bg-[#14091E] px-5 py-7 min-h-[168px] flex flex-col justify-end">
            <img
              src={imgUrl}
              alt={item.image_alt || `${item.title} poster`}
              className="absolute inset-0 h-full w-full object-cover blur-[0.75px] scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#1A0826]/45"
            />
            <div className="relative z-10 space-y-1.5">
              {showBadge && item.badge && (
                <span className="datara-mono-label inline-block border border-[#14091E] bg-[#E61C7A] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                  {item.badge}
                </span>
              )}
              <h3 className="datara-display text-2xl font-extrabold text-white leading-tight break-words">
                {item.title}
              </h3>
              {item.subtitle && (
                <p className="text-xs font-medium text-[#F5E11B] break-words">{item.subtitle}</p>
              )}
            </div>
          </div>
        ) : imgUrl || item.imageIsStaged ? (
          <div className="border-b-2 border-[#14091E] bg-[#F4EFF8]">
            <MediaPreviewOrFallback
              url={imgUrl}
              isStaged={item.imageIsStaged}
              alt={item.image_alt || `${item.title} poster`}
              ratioClass={imageRatio || 'aspect-[16/9]'}
              fit={imageRatio === '3/4' || imageRatio === 'auto' ? 'contain' : 'cover'}
            />
          </div>
        ) : (
          <div className="border-b-2 border-[#14091E] datara-bg-violet px-5 py-6 flex flex-col justify-end min-h-[132px]">
            {showBadge && item.badge && (
              <span className="datara-mono-label inline-block self-start border border-[#14091E] bg-[#E61C7A] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white mb-2">
                {item.badge}
              </span>
            )}
            <h3 className="datara-display text-2xl font-extrabold text-[#F5E11B] leading-tight break-words">
              {item.title}
            </h3>
            {item.subtitle && (
              <p className="mt-1 text-xs font-medium text-white/85 break-words">{item.subtitle}</p>
            )}
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-3">
          {(imgUrl || item.imageIsStaged) && imagePlacement !== 'background' && (
            <div className="space-y-1.5">
              {showBadge && item.badge && (
                <span className="datara-mono-label inline-block border border-[#14091E] bg-[#E61C7A] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                  {item.badge}
                </span>
              )}
              <h3 className="datara-display text-xl font-extrabold text-[#14091E] leading-tight break-words">
                {item.title}
              </h3>
              {item.subtitle && (
                <p className="text-xs font-semibold text-[#5B1E84] break-words">{item.subtitle}</p>
              )}
            </div>
          )}

          {item.short_description && (
            <p className="text-sm leading-relaxed text-[#574864] break-words">
              {item.short_description}
            </p>
          )}

          {(dateLabel || timeLabel || item.venue) && (
            <dl className="pt-1 space-y-1.5 text-xs font-semibold text-[#574864]">
              {dateLabel && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
                  <dt className="sr-only">Date</dt>
                  <dd className="break-words">{dateLabel}</dd>
                </div>
              )}
              {timeLabel && (
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
                  <dt className="sr-only">Time</dt>
                  <dd className="break-words">{timeLabel}</dd>
                </div>
              )}
              {item.venue && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
                  <dt className="sr-only">Venue</dt>
                  <dd className="break-words">{item.venue}</dd>
                </div>
              )}
            </dl>
          )}

          {metaEntries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {metaEntries.slice(0, 4).map(([k, v]) => (
                <span
                  key={k}
                  className="inline-block rounded border border-[#48116D]/20 bg-[#FAF7FD] px-2 py-0.5 text-[11px] font-semibold text-[#48116D]"
                >
                  {k}: {String(v)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {actionEl && (
        <div className="px-5 sm:px-6 pb-5 pt-3 border-t-2 border-[#14091E]/10 flex items-center justify-between">
          {actionEl}
        </div>
      )}
    </article>
  );
}

function SourceBackedCollectionBody({
  section,
  event,
  eventSlug,
  isPreview,
  onPreviewItemDetail,
}) {
  const sourceType = section?.source_config?.sourceType || 'technical_pre_events';
  const filterByEvent = section?.source_config?.filterByEvent !== false;
  const parentEventId = event?.id || null;

  const techState = useTechnicalPreEvents({
    parentEventId: sourceType === 'technical_pre_events' ? parentEventId : null,
  });
  const artistState = useArtists({
    eventId: sourceType === 'artists' ? parentEventId : null,
  });
  const awardsState = useAwards();
  const partnersState = usePartners();
  const galleryState = useGallery();
  const scheduleState = useSchedule({
    eventId: filterByEvent ? parentEventId : undefined,
  });

  const activeState = useMemo(() => {
    if (sourceType === 'technical_pre_events') {
      return {
        status: techState.status,
        error: techState.error,
        reload: techState.reload,
        cards: (techState.competitions || []).map((c, idx) => ({
          id: c.id,
          title: c.title,
          slug: c.slug,
          subtitle: null,
          short_description: c.shortDescription || c.description || '',
          badge: c.competitionType || 'Competition',
          imageUrl: c.posterUrl || null,
          image_alt: c.posterAlt || `${c.title} poster`,
          dateDisplay: c.dateDisplay,
          timeDisplay: c.timeDisplay,
          venue: c.venue,
          item_date: c.rawDate || null,
          display_order: c.displayOrder ?? idx,
          action_type: 'detail_page',
          action_label: 'View Details',
          sourceRoute: c.route,
        })),
      };
    }

    if (sourceType === 'artists') {
      return {
        status: artistState.status,
        error: artistState.error,
        reload: artistState.reload,
        cards: (artistState.artists || []).map((a, idx) => ({
          id: a.id,
          title: a.stageName || a.name,
          subtitle: a.stageName && a.name && a.stageName !== a.name ? a.name : null,
          short_description: a.bio || '',
          badge: a.isHeadliner ? 'Headliner' : a.genreOrRole || 'Artist',
          imageUrl: a.bannerUrl || a.photoUrl || null,
          image_alt: a.bannerAlt || a.photoAlt || a.name,
          venue: a.venue || null,
          display_order: a.displayOrder ?? idx,
          action_type: 'none',
        })),
      };
    }

    if (sourceType === 'award_categories' || sourceType === 'awardees') {
      const cats = awardsState.categories || [];
      const cards =
        sourceType === 'award_categories'
          ? cats.map((cat, idx) => ({
              id: cat.id,
              title: cat.name,
              short_description: cat.description || '',
              badge:
                Array.isArray(cat.awardees) && cat.awardees.length > 0
                  ? `${cat.awardees.length} Honouree${cat.awardees.length === 1 ? '' : 's'}`
                  : 'Award Category',
              imageUrl: cat.badgeUrl || null,
              image_alt: cat.badgeAlt || cat.name,
              display_order: cat.displayOrder ?? idx,
              action_type: 'none',
            }))
          : cats.flatMap((cat) =>
              (cat.awardees || []).map((aw, idx) => ({
                id: aw.id,
                title: aw.name,
                subtitle: [aw.designationOrRole, aw.organization].filter(Boolean).join(' · '),
                short_description: aw.achievementSummary || aw.bio || '',
                badge: cat.name,
                imageUrl: aw.photoUrl || null,
                image_alt: aw.photoAlt || aw.name,
                display_order: aw.displayOrder ?? idx,
                action_type: 'none',
              }))
            );
      return {
        status: awardsState.status,
        error: awardsState.error,
        reload: awardsState.reload,
        cards,
      };
    }

    if (sourceType === 'partners') {
      return {
        status: partnersState.status,
        error: partnersState.error,
        reload: partnersState.reload,
        cards: (partnersState.partners || []).map((p, idx) => ({
          id: p.id,
          title: p.name,
          subtitle: p.category || p.tier || null,
          short_description: p.description || '',
          badge: p.category || p.partner_type || 'Partner',
          imageUrl: p.logoUrl || p.logo_url || null,
          image_alt: p.logoAlt || p.logo_alt || `${p.name} logo`,
          display_order: p.display_order ?? idx,
          action_type: p.websiteUrl || p.website_url ? 'external_url' : 'none',
          action_label: 'Visit Website',
          action_url: p.websiteUrl || p.website_url || null,
        })),
      };
    }

    if (sourceType === 'gallery') {
      const items = (galleryState.images || []).filter((img) => {
        const imgEventId = img.event_id ?? img.source?.event_id;
        return !filterByEvent || !parentEventId || !imgEventId || imgEventId === parentEventId;
      });
      return {
        status: galleryState.status,
        error: galleryState.error,
        reload: galleryState.reload,
        cards: items.map((img, idx) => ({
          id: img.id,
          title: img.title,
          short_description: img.caption || '',
          badge: img.source?.category || img.category || 'Gallery',
          imageUrl: img.url || img.image_url || img.thumbnail_url || null,
          image_alt: img.alt || img.title,
          display_order: img.display_order ?? idx,
          action_type: 'none',
        })),
      };
    }

    if (sourceType === 'schedules') {
      const entries = (scheduleState.groups || []).flatMap((g) =>
        (g.items || []).map((item, idx) => ({
          id: item.id,
          title: item.title,
          subtitle: item.timeLabel || null,
          short_description: item.description || '',
          badge: g.dateLabel || 'Schedule',
          venue: item.venue || null,
          display_order: idx,
          action_type: 'none',
        }))
      );
      return {
        status: scheduleState.status,
        error: scheduleState.error,
        reload: scheduleState.reload,
        cards: entries,
      };
    }

    return { status: 'ready', error: null, reload: () => {}, cards: [] };
  }, [
    sourceType,
    techState,
    artistState,
    awardsState,
    partnersState,
    galleryState,
    scheduleState,
    filterByEvent,
    parentEventId,
  ]);

  if (activeState.status === 'loading') {
    return <LoadingState message="Loading collection..." />;
  }
  if (activeState.status === 'error') {
    return (
      <ErrorState
        title="Unable to load collection"
        message={activeState.error?.message || 'Could not load linked records.'}
        onRetry={activeState.reload}
      />
    );
  }

  const sorted = sortCards(activeState.cards, section?.layout_config?.defaultSort || 'manual');
  if (sorted.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title={section?.section_data?.emptyMessage || 'To Be Announced'}
        description="Published items will appear here automatically once added."
      />
    );
  }

  const alignClass =
    section?.layout_config?.cardAlignment === 'start' ? 'justify-start' : 'justify-center';

  return (
    <div className={`flex flex-wrap items-stretch gap-6 ${alignClass}`}>
      {sorted.map((item) => (
        <BuilderCardItem
          key={item.id}
          item={item}
          layoutConfig={section.layout_config}
          eventSlug={eventSlug}
          isPreview={isPreview}
          onPreviewItemDetail={onPreviewItemDetail}
        />
      ))}
    </div>
  );
}

export function CardCollectionSection({
  section,
  event,
  eventSlug,
  isPreview,
  onPreviewItemDetail,
}) {
  const isSourceBacked = section?.source_config?.mode === 'source';
  const sortedCustomItems = useMemo(
    () => sortCards(section?.items || [], section?.layout_config?.defaultSort || 'manual'),
    [section?.items, section?.layout_config?.defaultSort]
  );

  const alignClass =
    section?.layout_config?.cardAlignment === 'start' ? 'justify-start' : 'justify-center';

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] max-w-3xl whitespace-pre-line">
          {section.content}
        </p>
      )}
      {isSourceBacked ? (
        <SourceBackedCollectionBody
          section={section}
          event={event}
          eventSlug={eventSlug}
          isPreview={isPreview}
          onPreviewItemDetail={onPreviewItemDetail}
        />
      ) : sortedCustomItems.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={section?.section_data?.emptyMessage || 'To Be Announced'}
          description="Items for this section will appear here once published."
        />
      ) : (
        <div className={`flex flex-wrap items-stretch gap-6 ${alignClass}`}>
          {sortedCustomItems.map((item) => (
            <BuilderCardItem
              key={item.id}
              item={item}
              layoutConfig={section.layout_config}
              eventSlug={eventSlug}
              isPreview={isPreview}
              onPreviewItemDetail={onPreviewItemDetail}
            />
          ))}
        </div>
      )}
    </div>
  );
}
