import React from 'react';
import { Award, User } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import EventHeroBanner from '../components/EventHeroBanner';
import LoadingState from '../components/LoadingState';
import SectionHeading from '../components/SectionHeading';
import { useAwards } from '../hooks/useDataraData';
import { EventStatusBadge, PublishedEventGate } from '../integration';

function WomenInExcellenceContent({ liveEvent }) {
  const { categories, status, error, reload } = useAwards();
  const categoryCount = status === 'ready' && categories.length > 0 ? categories.length : 5;

  return (
    <DataraLayout>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-12">
        {/* 1. Hero */}
        <section aria-label="Hero" className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="datara-mono-label inline-block border-2 border-[#170C2B] bg-[#E6177C] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-[3px_3px_0_#170C2B]">
              A Flagship Event of DATARA ’27
            </span>
            <EventStatusBadge slug="women-in-excellence" />
          </div>

          <div className="space-y-3 max-w-3xl">
            <h1 className="datara-display text-3xl min-[400px]:text-4xl sm:text-5xl font-extrabold tracking-tight text-[#170C2B]">
              DISHA ’27
              <span className="mt-1.5 block text-2xl sm:text-3xl text-[#5E1A93]">
                Women in Excellence
              </span>
            </h1>
            <p className="text-base sm:text-lg font-medium text-[#5A4D6B]">
              Celebrating Excellence. Honouring Leadership. Inspiring Generations.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold uppercase tracking-wider text-[#E6177C]">
              <span>16 January 2027 | 10:00 AM onwards</span>
              <span>Christ College of Engineering (Autonomous), Irinjalakuda</span>
            </div>
          </div>

          <EventHeroBanner
            event={liveEvent}
            title={liveEvent.title || 'DISHA ’27 - Women in Excellence'}
          />
        </section>

        {/* 2. About the Event */}
        <section aria-label="About the Event" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="About the Event"
            title="Recognising Excellence. Inspiring Change."
          />
          <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-6 space-y-3 text-sm sm:text-base leading-relaxed text-[#170C2B]/80">
            <p>
              DISHA ’27 is a distinguished award initiative under DATARA ’27, dedicated to recognising
              exceptional women whose achievements, leadership and contributions have created a
              meaningful impact on society.
            </p>
            <p>
              Celebrating excellence across diverse professional fields, DISHA ’27 honours
              individuals who inspire progress, challenge boundaries and pave the way for future
              generations.
            </p>
          </div>
        </section>

        {/* 3. Award Categories */}
        <section aria-label="Award Categories" className="space-y-6">
          <SectionHeading
            as="h2"
            eyebrow="Categories"
            title="Award Categories"
          />

          {status === 'loading' ? (
            <LoadingState message="Loading award categories..." />
          ) : status === 'error' ? (
            <ErrorState
              title="Unable to load award categories"
              message={
                error?.message || 'Unable to load published award categories. Please try again.'
              }
              onRetry={reload}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={Award}
              title="Award categories will be announced soon."
              description="Official DISHA ’27 award categories will be published here once confirmed by the organisers."
            />
          ) : (
            <div
              data-testid="award-categories-grid"
              className="flex flex-wrap items-stretch justify-center gap-5"
            >
              {categories.map((category, index) => {
                const awardees = Array.isArray(category.awardees) ? category.awardees : [];

                return (
                  <article
                    key={category.id || category.slug || category.name}
                    className="w-full sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_2.5rem)/3)] rounded-2xl border border-[#5E1A93]/15 bg-white p-6 flex flex-col"
                  >
                    <div>
                      {category.badgeUrl ? (
                        <div className="mb-4 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-[#5E1A93]/15 bg-[#E9DAB4]/40 p-1">
                          <img
                            src={category.badgeUrl}
                            alt={category.badgeAlt || `${category.name} badge`}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9DAB4] text-[#5E1A93] mb-4">
                          <Award className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}

                      <p className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#E6177C] mb-1">
                        {String(index + 1).padStart(2, '0')} / AWARD CATEGORY
                      </p>
                      <h3 className="datara-heading text-lg font-bold text-[#170C2B] break-words">
                        {category.name}
                      </h3>
                      {category.description && (
                        <p className="mt-2 text-sm text-[#170C2B]/75 break-words">
                          {category.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 border-t border-[#5E1A93]/10 pt-4">
                      {awardees.length === 0 ? (
                        <p className="text-xs font-medium text-[#5A4D6B]">
                          Awardees will be announced soon.
                        </p>
                      ) : (
                        <ul className="space-y-4" aria-label={`${category.name} awardees`}>
                          {awardees.map((awardee) => {
                            const roleOrg = [awardee.designation, awardee.organisation]
                              .filter(Boolean)
                              .join(' · ');

                            return (
                              <li
                                key={awardee.id || awardee.name}
                                className="rounded-xl border border-[#5E1A93]/12 bg-[#F8EEDA] p-4 space-y-3"
                              >
                                {awardee.photoUrl ? (
                                  <div
                                    data-testid="awardee-portrait-frame"
                                    className="mx-auto flex aspect-[3/4] w-full max-w-[220px] items-center justify-center overflow-hidden rounded-xl border border-[#5E1A93]/15 bg-[#F0E3C4]"
                                  >
                                    <img
                                      src={awardee.photoUrl}
                                      alt={awardee.photoAlt || `${awardee.name} portrait`}
                                      className="h-full w-full object-contain"
                                    />
                                  </div>
                                ) : (
                                  <div
                                    aria-hidden="true"
                                    data-testid="awardee-fallback-avatar"
                                    className="mx-auto flex aspect-[3/4] w-full max-w-[220px] items-center justify-center rounded-xl border border-[#5E1A93]/15 bg-[#E9DAB4]/60 text-[#5E1A93]"
                                  >
                                    <User className="h-12 w-12" />
                                  </div>
                                )}

                                <div className="min-w-0 space-y-1">
                                  <h4 className="datara-heading text-base font-bold text-[#170C2B] break-words">
                                    {awardee.name}
                                  </h4>
                                  {roleOrg && (
                                    <p className="text-xs font-semibold text-[#5E1A93] break-words">
                                      {roleOrg}
                                    </p>
                                  )}
                                  {awardee.achievementSummary && (
                                    <p className="text-xs leading-relaxed text-[#170C2B]/85 break-words">
                                      {awardee.achievementSummary}
                                    </p>
                                  )}
                                  {awardee.bio && (
                                    <p className="text-xs leading-relaxed text-[#5A4D6B] break-words">
                                      {awardee.bio}
                                    </p>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Event Details */}
        <section aria-label="Event Details" className="space-y-6">
          <SectionHeading
            as="h2"
            eyebrow="Overview"
            title="Event Details"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Date</div>
              <div className="mt-1 font-semibold text-[#170C2B]">16 January 2027</div>
            </div>
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Time</div>
              <div className="mt-1 font-semibold text-[#170C2B]">10:00 AM onwards</div>
            </div>
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Venue</div>
              <div className="mt-1 font-semibold text-[#170C2B]">
                Christ College of Engineering (Autonomous), Irinjalakuda
              </div>
            </div>
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Event</div>
              <div className="mt-1 font-semibold text-[#170C2B]">
                Department Day &amp; Award Ceremony
              </div>
            </div>
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                Award Categories
              </div>
              <div className="mt-1 font-semibold text-[#170C2B]">{categoryCount}</div>
            </div>
            <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                Flagship
              </div>
              <div className="mt-1 font-semibold text-[#170C2B]">DATARA ’27</div>
            </div>
          </div>
        </section>

        {/* 5. Organised By */}
        <section aria-label="Organised By" className="space-y-4">
          <SectionHeading
            as="h2"
            eyebrow="Host"
            title="Organised By"
          />
          <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-6 space-y-1.5">
            <p className="datara-heading text-lg font-bold text-[#5E1A93]">
              DELTA - Data Oriented Thinkers&apos; Association
            </p>
            <p className="text-sm text-[#170C2B]/75">
              Department of Computer Science and Engineering (Data Science), Christ College of
              Engineering (Autonomous), Irinjalakuda.
            </p>
          </div>
        </section>
      </div>
    </DataraLayout>
  );
}

export default function WomenInExcellence() {
  return (
    <PublishedEventGate slug="women-in-excellence">
      {(liveEvent) => <WomenInExcellenceContent liveEvent={liveEvent} />}
    </PublishedEventGate>
  );
}
