import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import ErrorState from '../components/ErrorState';
import EventHeroBanner from '../components/EventHeroBanner';
import LoadingState from '../components/LoadingState';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import SectionHeading from '../components/SectionHeading';
import { useTechnicalPreEvents } from '../hooks/useDataraData';
import { PublishedEventGate } from '../integration';

function CompetitionDetailBody({ competition }) {
  const heroMediaEvent = {
    title: competition.title,
    landscape_banner_url: competition.landscapeBannerUrl,
    landscape_banner_alt: competition.landscapeBannerAlt,
    portrait_banner_url: competition.portraitBannerUrl,
    portrait_banner_alt: competition.portraitBannerAlt,
    poster_url: competition.posterUrl,
    poster_alt: competition.posterAlt,
  };

  const infoItems = [
    competition.dateDisplay && { label: 'Date', value: competition.dateDisplay, icon: Calendar },
    competition.timeDisplay && { label: 'Time', value: competition.timeDisplay, icon: Clock },
    competition.venue && { label: 'Venue', value: competition.venue, icon: MapPin },
    competition.eligibility && {
      label: 'Eligibility',
      value: competition.eligibility,
      icon: ShieldCheck,
    },
    competition.maxTeamSize && {
      label: 'Team Size',
      value:
        competition.maxTeamSize === 1
          ? 'Individual (1 member)'
          : `Up to ${competition.maxTeamSize} members`,
      icon: Users,
    },
  ].filter(Boolean);

  const hasAbout = Boolean(competition.description || competition.highlights);
  const hasRulesSection = Boolean(
    competition.rulesAndGuidelines ||
      competition.participationInstructions ||
      competition.additionalDetails
  );
  const hasPrizes = Boolean(competition.prizeInfo);
  const hasRegistration = Boolean(
    competition.registrationEnabled ||
      competition.registrationInstructions ||
      competition.deadlineDisplay ||
      competition.registrationUrl
  );
  const hasContact = Boolean(
    competition.coordinatorName || competition.coordinatorEmail
  );

  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <div>
        <Link
          to="/datara/events/pre-events"
          className="datara-mono-label inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5E1A93] hover:text-[#E6177C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Technical Pre-Events
        </Link>
      </div>

      {/* A. Hero */}
      <header className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="datara-mono-label inline-block border-2 border-[#170C2B] bg-[#E6177C] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-[3px_3px_0_#170C2B]">
            {competition.competitionType || 'Technical Pre-Event'}
          </span>
          {(competition.dateDisplay || competition.timeDisplay) && (
            <span className="text-xs font-bold uppercase tracking-wider text-[#E6177C]">
              {[competition.dateDisplay, competition.timeDisplay].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <SectionHeading
          as="h1"
          title={competition.title}
          subtitle={competition.shortDescription || null}
        />

        <EventHeroBanner event={heroMediaEvent} title={competition.title} />

        {(competition.dateDisplay || competition.timeDisplay || competition.venue) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {competition.dateDisplay && (
              <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Date</span>
                </div>
                <div className="mt-1 font-semibold text-[#170C2B] break-words">
                  {competition.dateDisplay}
                </div>
              </div>
            )}
            {competition.timeDisplay && (
              <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Time</span>
                </div>
                <div className="mt-1 font-semibold text-[#170C2B] break-words">
                  {competition.timeDisplay}
                </div>
              </div>
            )}
            {competition.venue && (
              <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Venue</span>
                </div>
                <div className="mt-1 font-semibold text-[#170C2B] break-words">
                  {competition.venue}
                </div>
              </div>
            )}
          </div>
        )}

        {competition.registrationEnabled && competition.registrationUrl && (
          <div>
            <PrimaryButton
              href={competition.registrationUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Register Now
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </PrimaryButton>
          </div>
        )}
      </header>

      {/* B. About the Competition */}
      {hasAbout && (
        <section aria-label="About the Competition" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="About"
            title="About the Competition"
          />
          <div className="datara-card bg-white p-6 sm:p-8 space-y-5">
            {competition.description && (
              <p className="text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                {competition.description}
              </p>
            )}
            {competition.highlights && (
              <div className={competition.description ? 'border-t border-[#5E1A93]/15 pt-4' : ''}>
                <h3 className="datara-mono-label flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#5E1A93] mb-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#E6177C]" aria-hidden="true" />
                  Highlights
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                  {competition.highlights}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* C. Competition Information */}
      {infoItems.length > 0 && (
        <section aria-label="Competition Information" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Overview"
            title="Competition Information"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {infoItems.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </div>
                <div className="mt-1 font-semibold text-[#170C2B] break-words">{value}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* D. Rules & Guidelines */}
      {hasRulesSection && (
        <section aria-label="Rules and Guidelines" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Guidelines"
            title="Rules & Guidelines"
          />
          <div className="datara-card bg-white p-6 sm:p-8 space-y-5">
            {competition.rulesAndGuidelines && (
              <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                {competition.rulesAndGuidelines}
              </p>
            )}
            {competition.participationInstructions && (
              <div
                className={
                  competition.rulesAndGuidelines ? 'border-t border-[#5E1A93]/15 pt-4' : ''
                }
              >
                <h3 className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#5E1A93] mb-2">
                  Participation Instructions
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                  {competition.participationInstructions}
                </p>
              </div>
            )}
            {competition.additionalDetails && (
              <div
                className={
                  competition.rulesAndGuidelines || competition.participationInstructions
                    ? 'border-t border-[#5E1A93]/15 pt-4'
                    : ''
                }
              >
                <h3 className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#5E1A93] mb-2">
                  Additional Details
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                  {competition.additionalDetails}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* E. Prizes */}
      {hasPrizes && (
        <section aria-label="Prizes" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Awards"
            title="Prizes"
          />
          <div className="datara-card bg-white p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE02E] border-2 border-[#170C2B] text-[#170C2B]">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                {competition.prizeInfo}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* F. Registration */}
      {hasRegistration && (
        <section aria-label="Registration" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Participation"
            title="Registration"
          />
          <div className="datara-card bg-white p-6 sm:p-8 space-y-4">
            {competition.deadlineDisplay && (
              <div className="text-sm font-semibold text-[#170C2B]">
                <span className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#E6177C] mr-2">
                  Deadline:
                </span>
                <span>{competition.deadlineDisplay}</span>
              </div>
            )}
            {competition.registrationInstructions && (
              <p className="text-sm sm:text-base leading-relaxed text-[#5A4D6B] whitespace-pre-line break-words">
                {competition.registrationInstructions}
              </p>
            )}
            {competition.registrationEnabled && competition.registrationUrl && (
              <div className="pt-1">
                <PrimaryButton
                  href={competition.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Proceed to Registration
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </PrimaryButton>
              </div>
            )}
          </div>
        </section>
      )}

      {/* G. Contact */}
      {hasContact && (
        <section aria-label="Contact Coordinator" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Queries"
            title="Contact Coordinator"
          />
          <div className="datara-card bg-white p-6 space-y-2.5 text-sm text-[#170C2B]">
            {competition.coordinatorName && (
              <div className="flex items-center gap-2 font-bold text-[#170C2B]">
                <User className="h-4 w-4 text-[#5E1A93] shrink-0" aria-hidden="true" />
                <span>{competition.coordinatorName}</span>
              </div>
            )}
            {competition.coordinatorEmail && (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#E6177C] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${competition.coordinatorEmail}`}
                  className="font-medium text-[#5E1A93] hover:text-[#E6177C] underline break-all"
                >
                  {competition.coordinatorEmail}
                </a>
              </div>
            )}
          </div>
        </section>
      )}
    </section>
  );
}

function TechnicalPreEventDetailContent({ liveEvent, slug }) {
  const { competitions, status, reload } = useTechnicalPreEvents({
    parentEventId: liveEvent.id,
  });

  const competition = useMemo(
    () => competitions.find((item) => item.slug === slug) || null,
    [competitions, slug]
  );

  if (status === 'loading') {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Loading competition details</h1>
          <LoadingState message="Loading competition details..." />
        </section>
      </DataraLayout>
    );
  }

  if (status === 'error') {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Competition unavailable</h1>
          <ErrorState
            title="Unable to load competition"
            message="We could not load this technical competition right now. Please try again."
            onRetry={reload}
          />
        </section>
      </DataraLayout>
    );
  }

  if (!competition) {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-3xl px-4 sm:px-6 py-24 text-center">
          <p className="datara-mono-label text-xs font-extrabold uppercase tracking-widest text-[#E6177C] mb-3">
            Unavailable
          </p>
          <h1 className="datara-display text-4xl font-extrabold text-[#170C2B] mb-4">
            Competition Not Available
          </h1>
          <p className="text-base text-[#5A4D6B] mb-8">
            This technical competition is not currently published or does not exist.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <PrimaryButton to="/datara/events/pre-events">
              View Technical Pre-Events
            </PrimaryButton>
            <SecondaryButton to="/datara/events">Browse All Events</SecondaryButton>
          </div>
        </section>
      </DataraLayout>
    );
  }

  return (
    <DataraLayout>
      <CompetitionDetailBody competition={competition} />
    </DataraLayout>
  );
}

export default function TechnicalPreEventDetail() {
  const { slug } = useParams();

  return (
    <PublishedEventGate slug="pre-events">
      {(liveEvent) => <TechnicalPreEventDetailContent liveEvent={liveEvent} slug={slug} />}
    </PublishedEventGate>
  );
}
