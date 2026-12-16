import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  HelpCircle,
  Mail,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import EventHeroBanner from '../../components/EventHeroBanner';
import SectionHeading from '../../components/SectionHeading';
import { EventStatusBadge } from '../../integration';
import { useGallery } from '../../hooks/useDataraData';
import { formatEventCategory, formatEventDateLabel, formatEventTimeLabel } from '../../selectors/events';
import { safeExternalUrl } from '../../utils/url';
import { BuilderSectionHeader, MediaPreviewOrFallback, ratioToClass } from './BuilderSectionPrimitives';

function renderCtaButton(label, url, primary = true) {
  const safe = safeExternalUrl(url);
  if (!safe || !label) return null;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className={
        primary
          ? 'datara-btn datara-mono-label inline-flex items-center gap-2 bg-[#5B1E84] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#E61C7A]'
          : 'datara-btn datara-mono-label inline-flex items-center gap-2 bg-white px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#14091E] hover:bg-[#F5E11B]'
      }
    >
      {label}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  );
}

export function HeroSection({
  section,
  event,
  detailItem = null,
  backTo = '/datara/events',
  backLabel = 'Back to Events',
  isPreview = false,
  onPreviewBack = null,
}) {
  const data = section?.section_data || {};
  const layout = section?.layout_config || {};
  const fallbackTitle = section?.heading || detailItem?.title || event?.title || 'Event';
  const fallbackSubtitle =
    section?.subheading ||
    detailItem?.subtitle ||
    detailItem?.short_description ||
    event?.subtitle ||
    event?.short_description ||
    null;

  const badgeText =
    section?.eyebrow ||
    detailItem?.badge ||
    (event?.category ? formatEventCategory(event.category) : null);

  const dateLabel = detailItem?.dateDisplay || (event ? formatEventDateLabel(event) : null);
  const timeLabel = detailItem?.timeDisplay || (event ? formatEventTimeLabel(event) : null);

  const bannerEvent = {
    title: fallbackTitle,
    landscape_banner_url:
      section?.landscapeBannerUrl ||
      detailItem?.landscapeBannerUrl ||
      event?.landscape_banner_url ||
      null,
    landscape_banner_alt:
      section?.landscape_banner_alt ||
      detailItem?.landscape_banner_alt ||
      event?.landscape_banner_alt ||
      null,
    portrait_banner_url:
      section?.portraitBannerUrl ||
      detailItem?.portraitBannerUrl ||
      event?.portrait_banner_url ||
      null,
    portrait_banner_alt:
      section?.portrait_banner_alt ||
      detailItem?.portrait_banner_alt ||
      event?.portrait_banner_alt ||
      null,
    poster_url:
      section?.mediaUrl ||
      detailItem?.imageUrl ||
      event?.poster_url ||
      null,
    poster_alt:
      section?.media_alt ||
      detailItem?.image_alt ||
      event?.poster_alt ||
      null,
  };

  const hasStagedHeroBanner =
    section?.landscapeBannerIsStaged ||
    section?.portraitBannerIsStaged ||
    section?.mediaIsStaged ||
    detailItem?.landscapeBannerIsStaged ||
    detailItem?.portraitBannerIsStaged ||
    detailItem?.imageIsStaged;

  const primaryCta = renderCtaButton(data.primaryCtaLabel, data.primaryCtaUrl, true);
  const secondaryCta = renderCtaButton(data.secondaryCtaLabel, data.secondaryCtaUrl, false);

  return (
    <header className="space-y-6">
      {layout.showBackLink !== false && (
        <div>
          {isPreview && typeof onPreviewBack === 'function' ? (
            <button
              type="button"
              onClick={onPreviewBack}
              className="datara-mono-label inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {backLabel}
            </button>
          ) : (
            <Link
              to={backTo}
              className="datara-mono-label inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {backLabel}
            </Link>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {badgeText && (
          <span className="datara-mono-label inline-block border-2 border-[#14091E] bg-[#E61C7A] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-[3px_3px_0_#14091E]">
            {badgeText}
          </span>
        )}
        {layout.showStatusBadge !== false && event?.slug && !detailItem && (
          <EventStatusBadge slug={event.slug} />
        )}
        {((dateLabel && dateLabel !== 'TBD') || timeLabel) && (
          <span className="text-xs font-bold uppercase tracking-wider text-[#D81B81]">
            {[dateLabel && dateLabel !== 'TBD' ? dateLabel : null, timeLabel]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </div>

      <SectionHeading as="h1" title={fallbackTitle} subtitle={fallbackSubtitle || undefined} />

      {section?.content && (
        <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}

      {(primaryCta || secondaryCta) && (
        <div className="flex flex-wrap items-center gap-3">
          {primaryCta}
          {secondaryCta}
        </div>
      )}

      <EventHeroBanner event={bannerEvent} title={fallbackTitle} />

      {isPreview &&
        hasStagedHeroBanner &&
        !bannerEvent.landscape_banner_url &&
        !bannerEvent.portrait_banner_url &&
        !bannerEvent.poster_url && (
          <div className="rounded-xl border-2 border-dashed border-[#D81B81]/40 bg-[#FAF7FD] px-4 py-3 text-xs font-semibold text-[#5B1E84]">
            Hero media is currently in private staging and must be promoted before publishing.
          </div>
        )}
    </header>
  );
}

export function RichTextSection({ section }) {
  const alignCenter = section?.layout_config?.alignment === 'center';
  return (
    <div className={`space-y-5 ${alignCenter ? 'text-center' : ''}`}>
      <BuilderSectionHeader section={section} />
      {section.content ? (
        <article className="datara-card bg-white p-6 sm:p-8">
          <div className="text-sm sm:text-base leading-relaxed text-[#14091E]/85 whitespace-pre-line break-words">
            {section.content}
          </div>
        </article>
      ) : (
        <EmptyState
          title={section.heading || 'Details Coming Soon'}
          description="Content for this section will be published shortly."
        />
      )}
    </div>
  );
}

export function BannerSection({ section }) {
  const data = section?.section_data || {};
  const tone = section?.layout_config?.tone || 'violet';
  const bannerImg = safeExternalUrl(section?.landscapeBannerUrl || section?.mediaUrl);
  const cta = renderCtaButton(data.ctaLabel, data.ctaUrl, tone !== 'violet');

  const toneClass =
    tone === 'yellow'
      ? 'datara-card-yellow bg-[#F5E11B] text-[#14091E]'
      : tone === 'magenta'
      ? 'datara-card-magenta bg-[#E61C7A] text-white'
      : 'datara-card-violet datara-bg-violet bg-[#5B1E84] text-white';

  return (
    <div data-testid="builder-banner-card" className={`overflow-hidden ${toneClass}`}>
      {bannerImg && (
        <div className="border-b-2 border-[#14091E] bg-[#14091E] aspect-[16/9] max-h-[360px] w-full overflow-hidden">
          <img
            src={bannerImg}
            alt={section?.landscape_banner_alt || section?.media_alt || section?.heading || 'Banner'}
            className="h-full w-full object-cover"
          />
        </div>
      )}
      <div className="p-6 sm:p-8 space-y-4 min-w-0">
        {section?.eyebrow && (
          <p className="datara-mono-label datara-wrap-anywhere text-xs font-extrabold uppercase tracking-[0.2em] opacity-90">
            {section.eyebrow}
          </p>
        )}
        {section?.heading && (
          <h2 className="datara-display datara-wrap-anywhere text-2xl sm:text-3xl font-extrabold leading-tight">
            {section.heading}
          </h2>
        )}
        {section?.subheading && (
          <p className="datara-wrap-anywhere text-sm sm:text-base font-medium opacity-90">{section.subheading}</p>
        )}
        {section?.content && (
          <p className="datara-wrap-anywhere text-sm sm:text-base leading-relaxed opacity-90 whitespace-pre-line">
            {section.content}
          </p>
        )}
        {cta && <div className="pt-2">{cta}</div>}
      </div>
    </div>
  );
}

export function MediaSplitSection({ section, imageFirst = true }) {
  const data = section?.section_data || {};
  const ratioClass = ratioToClass(section?.layout_config?.imageRatio || '4/3');
  const mediaUrl = safeExternalUrl(section?.mediaUrl);
  const cta = renderCtaButton(data.ctaLabel, data.ctaUrl, true);

  return (
    <div className="datara-card bg-white p-5 sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center">
        <div className={`min-w-0 ${imageFirst ? 'order-1' : 'order-2 lg:order-2'}`}>
          <MediaPreviewOrFallback
            url={mediaUrl}
            isStaged={section?.mediaIsStaged}
            alt={section?.media_alt || section?.heading || 'Section visual'}
            ratioClass={ratioClass || 'aspect-[4/3]'}
            fit="contain"
            className="rounded-xl border border-[#48116D]/15"
          />
          {!mediaUrl && !section?.mediaIsStaged && (
            <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-[#48116D]/25 bg-[#FAF7FD] text-xs font-semibold text-[#574864]">
              Media image not uploaded yet.
            </div>
          )}
        </div>
        <div className={`min-w-0 space-y-4 ${imageFirst ? 'order-2' : 'order-1 lg:order-1'}`}>
          <BuilderSectionHeader section={section} />
          {section?.content && (
            <p className="datara-wrap-anywhere text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
              {section.content}
            </p>
          )}
          {cta && <div className="pt-2">{cta}</div>}
        </div>
      </div>
    </div>
  );
}

export function ImageTextSection({ section }) {
  return <MediaSplitSection section={section} imageFirst />;
}

export function TextImageSection({ section }) {
  return <MediaSplitSection section={section} imageFirst={false} />;
}

export function StatisticsSection({ section }) {
  const stats = Array.isArray(section?.section_data?.stats) ? section.section_data.stats : [];
  return (
    <div className="space-y-6 min-w-0">
      <BuilderSectionHeader section={section} />
      {stats.length === 0 ? (
        <EmptyState title="Statistics Pending" description="Highlights will appear once configured." />
      ) : (
        <div className="flex flex-wrap items-stretch justify-center gap-5">
          {stats.map((st, idx) => (
            <div
              key={`${st.label}-${idx}`}
              className="datara-card w-full sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)] bg-white p-6 text-center space-y-1.5"
            >
              <div className="datara-display datara-wrap-anywhere text-3xl sm:text-4xl font-extrabold text-[#5B1E84]">
                {st.value}
              </div>
              <div className="datara-mono-label datara-wrap-anywhere text-xs font-extrabold uppercase tracking-wider text-[#E61C7A]">
                {st.label}
              </div>
              {st.note && <p className="datara-wrap-anywhere text-xs text-[#574864]">{st.note}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function QuoteSection({ section }) {
  const data = section?.section_data || {};
  return (
    <div className="space-y-4 min-w-0">
      <BuilderSectionHeader section={section} />
      <blockquote className="datara-card-yellow bg-[#F5E11B] p-6 sm:p-8 text-[#14091E] space-y-3">
        <p className="datara-display datara-wrap-anywhere text-xl sm:text-2xl font-extrabold leading-snug whitespace-pre-line">
          &ldquo;{section.content || section.subheading || 'Quote text'}&rdquo;
        </p>
        {(data.author || data.role) && (
          <footer className="datara-mono-label datara-wrap-anywhere text-xs font-extrabold uppercase tracking-wider text-[#5B1E84]">
            {[data.author, data.role].filter(Boolean).join(' — ')}
          </footer>
        )}
      </blockquote>
    </div>
  );
}

export function CustomInfoCardsSection({ section }) {
  const cards = Array.isArray(section?.section_data?.cards) ? section.section_data.cards : [];
  return (
    <div className="space-y-6 min-w-0">
      <BuilderSectionHeader section={section} />
      {cards.length === 0 ? (
        <EmptyState title="No Info Cards Added" description="Cards will appear here once published." />
      ) : (
        <div className="flex flex-wrap items-stretch justify-center gap-5">
          {cards.map((card, idx) => (
            <article
              key={`${card.title}-${idx}`}
              className="datara-card w-full sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)] bg-white p-6 space-y-2.5"
            >
              {card.badge && (
                <span className="datara-mono-label datara-wrap-anywhere inline-block max-w-full border border-[#14091E] bg-[#F5E11B] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#14091E]">
                  {card.badge}
                </span>
              )}
              <h3 className="datara-display datara-wrap-anywhere text-lg font-extrabold text-[#5B1E84]">
                {card.title}
              </h3>
              {card.description && (
                <p className="datara-wrap-anywhere text-sm text-[#574864] leading-relaxed whitespace-pre-line">
                  {card.description}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function SpeakersGuestsSection({ section }) {
  const speakers = Array.isArray(section?.section_data?.speakers)
    ? section.section_data.speakers
    : [];
  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {speakers.length === 0 ? (
        <EmptyState
          icon={User}
          title="Speakers & Guests To Be Announced"
          description="Speaker profiles will appear here once confirmed."
        />
      ) : (
        <div className="flex flex-wrap items-stretch justify-center gap-6">
          {speakers.map((sp, idx) => (
            <article
              key={`${sp.name}-${idx}`}
              className="datara-card w-full sm:w-[calc((100%_-_1.5rem)/2)] lg:w-[calc((100%_-_3rem)/3)] bg-white p-6 space-y-2.5"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE5F0] text-[#5B1E84]">
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="datara-display text-xl font-extrabold text-[#14091E]">{sp.name}</h3>
              {(sp.role || sp.organization) && (
                <p className="text-xs font-bold uppercase tracking-wider text-[#E61C7A]">
                  {[sp.role, sp.organization].filter(Boolean).join(' · ')}
                </p>
              )}
              {sp.topic && (
                <p className="text-sm font-semibold text-[#5B1E84]">Session: {sp.topic}</p>
              )}
              {sp.bio && <p className="text-sm text-[#574864]">{sp.bio}</p>}
              {sp.timeLabel && (
                <p className="text-xs font-semibold text-[#574864]">{sp.timeLabel}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function RulesEligibilitySection({ section }) {
  const data = section?.section_data || {};
  const rules = Array.isArray(data.rules) ? data.rules.filter(Boolean) : [];
  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      <div className="datara-card bg-white p-6 sm:p-8 space-y-4">
        {(data.eligibility || data.teamSize) && (
          <div className="flex flex-wrap gap-3">
            {data.eligibility && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#48116D]/20 bg-[#FAF7FD] px-3 py-1.5 text-xs font-bold text-[#48116D]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Eligibility: {data.eligibility}
              </span>
            )}
            {data.teamSize && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#48116D]/20 bg-[#FAF7FD] px-3 py-1.5 text-xs font-bold text-[#48116D]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Team Size: {data.teamSize}
              </span>
            )}
          </div>
        )}
        {section.content && (
          <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
            {section.content}
          </p>
        )}
        {rules.length > 0 && (
          <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-[#14091E]/85">
            {rules.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function PrizesSection({ section }) {
  const prizes = Array.isArray(section?.section_data?.prizes) ? section.section_data.prizes : [];
  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {section.content && (
        <p className="text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
          {section.content}
        </p>
      )}
      {prizes.length > 0 ? (
        <div className="flex flex-wrap items-stretch justify-center gap-5">
          {prizes.map((pr, idx) => (
            <div
              key={`${pr.rank}-${idx}`}
              className="datara-card w-full sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)] bg-white p-6 space-y-2"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5E11B] border border-[#14091E] text-[#14091E]">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#E61C7A]">
                {pr.rank}
              </div>
              <div className="datara-display text-2xl font-extrabold text-[#5B1E84]">
                {pr.reward}
              </div>
              {pr.note && <p className="text-sm text-[#574864]">{pr.note}</p>}
            </div>
          ))}
        </div>
      ) : (
        !section.content && (
          <EmptyState
            icon={Trophy}
            title="Prizes To Be Announced"
            description="Prize breakdown and awards will be announced soon."
          />
        )
      )}
    </div>
  );
}

export function FaqsSection({ section }) {
  const items = Array.isArray(section?.section_data?.items) ? section.section_data.items : [];
  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {items.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No FAQs Added Yet"
          description="Common participant questions will be published here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <details
              key={`${item.question}-${idx}`}
              className="datara-card group bg-white p-5 open:ring-2 open:ring-[#5B1E84]/20"
            >
              <summary className="cursor-pointer font-bold text-[#14091E] text-sm sm:text-base">
                {item.question}
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-[#574864] whitespace-pre-line">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

export function VideoSection({ section }) {
  const uploadedVideoUrl = safeExternalUrl(section?.mediaUrl);
  const externalVideoUrl = safeExternalUrl(section?.section_data?.externalVideoUrl);
  const caption = section?.section_data?.caption || section?.content;

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {uploadedVideoUrl ? (
        <div className="datara-card overflow-hidden bg-[#14091E]">
          <video controls className="w-full max-h-[540px]" src={uploadedVideoUrl} />
        </div>
      ) : externalVideoUrl ? (
        <div className="datara-card bg-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0 flex-1">
            <h3 className="datara-display datara-wrap-anywhere text-lg font-extrabold text-[#5B1E84]">
              Watch Event Video
            </h3>
            {caption && <p className="datara-wrap-anywhere text-sm text-[#574864]">{caption}</p>}
          </div>
          {renderCtaButton('Open Video Link', externalVideoUrl, true)}
        </div>
      ) : (
        <EmptyState title="Video Coming Soon" description="Video presentation has not been added yet." />
      )}
    </div>
  );
}

export function ImageCarouselSection({ section }) {
  const { images: galleryImages } = useGallery();
  const [activeIndex, setActiveIndex] = useState(0);

  const customSlides = Array.isArray(section?.section_data?.slides)
    ? section.section_data.slides
        .map((s) => ({
          url: safeExternalUrl(s?.url),
          alt: s?.alt || s?.caption || 'Carousel slide',
          caption: s?.caption || '',
        }))
        .filter((s) => s.url)
    : [];

  const uploadedMedia = safeExternalUrl(section?.mediaUrl);
  const slides =
    customSlides.length > 0
      ? customSlides
      : section?.source_config?.mode === 'source'
      ? galleryImages.map((img) => ({
          url: img.url || img.image_url || img.thumbnail_url,
          alt: img.alt || img.title,
          caption: img.title,
        }))
      : uploadedMedia
      ? [{ url: uploadedMedia, alt: section.media_alt || section.heading || 'Slide', caption: '' }]
      : [];

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const current = slides[safeIndex] || null;

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      {!current ? (
        <EmptyState title="No Slides Available" description="Images for this carousel will appear once published." />
      ) : (
        <div className="datara-card overflow-hidden bg-white">
          <div className="relative aspect-[16/9] bg-[#14091E] flex items-center justify-center">
            <img
              src={current.url}
              alt={current.alt}
              className="h-full w-full object-contain"
            />
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border-2 border-[#14091E] bg-[#F5E11B] p-2 text-[#14091E] shadow"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border-2 border-[#14091E] bg-[#F5E11B] p-2 text-[#14091E] shadow"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          {(current.caption || slides.length > 1) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#14091E]/10 px-5 py-3 text-xs font-semibold text-[#574864]">
              <span>{current.caption || `Slide ${safeIndex + 1}`}</span>
              {slides.length > 1 && (
                <span>
                  {safeIndex + 1} / {slides.length}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RegistrationSection({ section, event }) {
  const data = section?.section_data || {};
  const registrationUrl = safeExternalUrl(data.registrationUrl || event?.registration_url);
  const buttonLabel = data.buttonLabel || 'Register Now';

  return (
    <div className="space-y-6">
      <BuilderSectionHeader section={section} />
      <div className="datara-card bg-white p-5 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 max-w-2xl min-w-0">
          {data.statusLabel && (
            <span className="datara-mono-label datara-wrap-anywhere inline-block max-w-full border border-[#14091E] bg-[#F5E11B] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#14091E]">
              {data.statusLabel}
            </span>
          )}
          <p className="datara-wrap-anywhere text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
            {data.instructions ||
              section.content ||
              (registrationUrl
                ? 'Use the official registration link below to reserve your spot.'
                : 'Registration details will be announced soon.')}
          </p>
          {data.deadlineLabel && (
            <p className="datara-wrap-anywhere text-xs font-bold uppercase tracking-wider text-[#E61C7A]">
              Deadline: {data.deadlineLabel}
            </p>
          )}
        </div>

        {registrationUrl ? (
          <a
            href={registrationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="datara-btn datara-mono-label inline-flex items-center justify-center gap-2 bg-[#5B1E84] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#E61C7A] shrink-0"
          >
            {buttonLabel}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : (
          <span className="datara-mono-label inline-flex items-center border-2 border-[#14091E]/25 bg-[#FAF7FD] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#574864] shrink-0">
            Registration Link Pending
          </span>
        )}
      </div>
    </div>
  );
}

export function ExternalLinksSection({ section }) {
  const links = Array.isArray(section?.section_data?.links)
    ? section.section_data.links.filter((l) => safeExternalUrl(l?.url))
    : [];

  return (
    <div className="space-y-6 min-w-0">
      <BuilderSectionHeader section={section} />
      {links.length === 0 ? (
        <EmptyState title="No External Links Added" description="Links will appear here once published." />
      ) : (
        <div className="datara-link-grid datara-link-grid--two">
          {links.map((link, idx) => (
            <a
              key={`${link.label}-${idx}`}
              href={safeExternalUrl(link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="datara-card datara-link-card bg-white p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 hover:border-[#E61C7A]"
            >
              <div className="datara-link-card-body space-y-1 min-w-0 flex-1">
                <h3 className="datara-display datara-link-card-title text-base font-extrabold text-[#5B1E84]">
                  {link.label || link.url}
                </h3>
                {link.description && (
                  <p className="datara-link-card-desc text-xs text-[#574864]">{link.description}</p>
                )}
              </div>
              <ExternalLink className="h-4 w-4 text-[#E61C7A] shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function DownloadsSection({ section }) {
  const uploadedFile = safeExternalUrl(section?.mediaUrl);
  const downloads = Array.isArray(section?.section_data?.downloads)
    ? section.section_data.downloads.filter((d) => safeExternalUrl(d?.url))
    : [];

  const allFiles = [
    ...(uploadedFile
      ? [{ label: section.heading || 'Download Attached Document', url: uploadedFile, description: section.subheading || '' }]
      : []),
    ...downloads,
  ];

  return (
    <div className="space-y-6 min-w-0">
      <BuilderSectionHeader section={section} />
      {allFiles.length === 0 ? (
        <EmptyState title="No Downloads Available" description="Documents will be added when published." />
      ) : (
        <div className="datara-link-grid">
          {allFiles.map((file, idx) => (
            <a
              key={`${file.label}-${idx}`}
              href={safeExternalUrl(file.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="datara-card datara-link-card bg-white p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 hover:border-[#E61C7A]"
            >
              <div className="datara-link-card-body space-y-1 min-w-0 flex-1">
                <h3 className="datara-display datara-link-card-title text-base font-extrabold text-[#14091E]">
                  {file.label}
                </h3>
                {file.description && (
                  <p className="datara-link-card-desc text-xs text-[#574864]">{file.description}</p>
                )}
              </div>
              <Download className="h-4 w-4 text-[#5B1E84] shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function ImportantInstructionsSection({ section }) {
  const data = section?.section_data || {};
  const list = Array.isArray(data.instructions) ? data.instructions.filter(Boolean) : [];
  const hasCoord = Boolean(data.coordinatorName || data.coordinatorEmail);

  return (
    <div className="space-y-6 min-w-0">
      <BuilderSectionHeader section={section} />
      <div className="datara-card bg-white p-5 sm:p-8 space-y-4">
        {section.content && (
          <p className="datara-wrap-anywhere text-sm sm:text-base leading-relaxed text-[#574864] whitespace-pre-line">
            {section.content}
          </p>
        )}
        {list.length > 0 && (
          <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-[#14091E]/85">
            {list.map((line, idx) => (
              <li key={idx} className="datara-wrap-anywhere">{line}</li>
            ))}
          </ul>
        )}
        {hasCoord && (
          <div className="pt-4 border-t border-[#14091E]/10 space-y-2 text-sm min-w-0">
            <p className="datara-mono-label text-[11px] font-extrabold uppercase tracking-wider text-[#5B1E84]">
              Coordinator Contact
            </p>
            {data.coordinatorName && (
              <p className="datara-wrap-anywhere font-bold text-[#14091E]">{data.coordinatorName}</p>
            )}
            {data.coordinatorEmail && (
              <p className="inline-flex max-w-full items-center gap-2 min-w-0">
                <Mail className="h-4 w-4 text-[#E61C7A] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${data.coordinatorEmail}`}
                  className="datara-wrap-anywhere font-medium text-[#5B1E84] hover:text-[#E61C7A] underline"
                >
                  {data.coordinatorEmail}
                </a>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function UnknownSectionFallback({ section }) {
  return (
    <div className="datara-card bg-[#FAF7FD] p-6 space-y-2">
      <BuilderSectionHeader section={section} />
      {section?.content && (
        <p className="text-sm text-[#574864] whitespace-pre-line">{section.content}</p>
      )}
    </div>
  );
}
