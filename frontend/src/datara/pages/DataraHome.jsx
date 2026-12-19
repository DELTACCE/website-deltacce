import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { CountdownContainer, EventCardsContainer, RoadmapContainer } from '../integration';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import PassCountdown from '../components/PassCountdown';
import TopoBackground from '../components/motion/TopoBackground';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import useRevealScope from '../hooks/useRevealScope';
import { ABOUT_PILLARS, HACKNSKY_INFO } from '../data/events';
import { INITIAL_ANNOUNCEMENTS } from '../data/announcements';
import { FACULTY_COORDINATORS, STUDENT_COORDINATORS } from '../data/team';
import '../styles/dataraHome.css';

const MEGA_LETTERS = [
  { char: 'D', c: '#E6177C', a: '#FFE02E' },
  { char: 'A', c: '#A4E22B', a: '#E6177C' },
  { char: 'T', c: '#5E1A93', a: '#087A93' },
  { char: 'A', c: '#B04A86', a: '#FFE02E' },
  { char: 'R', c: '#087A93', a: '#E6177C' },
  { char: 'A', c: '#8E9A12', a: '#087A93' },
];

const PILLAR_STEPS = ['01 / Base camp', '02 / The climb', '03 / The summit'];

const NOTE_SKINS = ['n1', 'n2'];

const STUDENT_ACCENTS = [
  { c: 'var(--magenta)', fg: '#fff' },
  { c: 'var(--teal)', fg: '#fff' },
  { c: 'var(--orange)', fg: 'var(--ink)' },
  { c: 'var(--lime)', fg: 'var(--ink)' },
];

const CALENDAR_URL =
  'https://calendar.google.com/calendar/render?action=TEMPLATE&text=DATARA%20%E2%80%9927%20%E2%80%94%20Main%20Day&dates=20270116T043000Z/20270116T100000Z&location=Christ%20College%20of%20Engineering%20(Autonomous)%2C%20Irinjalakuda&details=Department%20Day%20%26%20DISHA%20%E2%80%9927%20(10%20AM%E2%80%931%20PM)%20and%20Pro%20Show%20(2%E2%80%933.30%20PM).';

function initials(name) {
  return String(name || '')
    .replace(/\./g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !/^(Ms|Mr|Dr|Smt|Prof)$/i.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

function ExpeditionSprites() {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'absolute' }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <symbol id="cabin" viewBox="0 0 48 58">
          <path d="M24 0v14" stroke="#170C2B" strokeWidth="3" strokeLinecap="round" />
          <rect x="5" y="13" width="38" height="7" rx="3.5" fill="#170C2B" />
          <path
            d="M8 21h32l4 9v20a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V30z"
            fill="#E6177C"
          />
          <rect x="11" y="28" width="11" height="12" rx="2.5" fill="#FFF7E6" />
          <rect x="26" y="28" width="11" height="12" rx="2.5" fill="#FFF7E6" />
          <rect x="4" y="44" width="40" height="3" fill="#170C2B" opacity=".25" />
        </symbol>
        <symbol id="arrow" viewBox="0 0 24 24">
          <path
            d="M5 12h14M13 6l6 6-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </symbol>
      </defs>
    </svg>
  );
}

function ArrowGlyph() {
  return (
    <svg aria-hidden="true" className="h-[18px] w-[18px] shrink-0">
      <use href="#arrow" />
    </svg>
  );
}

function PersonCard({ person, accent, delay }) {
  return (
    <Link
      className="person"
      to="/datara/contact"
      aria-label={`Contact ${person.name}`}
      style={{ '--c': accent.c, '--fg': accent.fg, '--d': delay }}
      data-reveal
    >
      <span className="av" aria-hidden="true">
        {initials(person.name)}
      </span>
      <b>{person.name}</b>
      <span className="role">{person.role}</span>
      <span className="ph">Contact the team →</span>
    </Link>
  );
}

/**
 * DATARA '27 "Expedition" home: a cable-car station on a topographic map.
 * Hero mega-letters + boarding pass, marquee tapes, split-flap departures,
 * admit-one tickets, HACKnSKY route profile, notice board, pillars, crew
 * manifest and the partnership stamp.
 */
export default function DataraHome() {
  const homeRef = useRef(null);
  const cableRef = useRef(null);
  const gondRef = useRef(null);

  useRevealScope(homeRef);

  // The cable car rides the line as the hero scrolls past.
  useEffect(() => {
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const place = () => {
      const box = cableRef.current;
      const gond = gondRef.current;
      if (!box || !gond) return;
      const height = (box.parentElement && box.parentElement.offsetHeight) || 1;
      const raw = reduced ? 0.35 : 0.1 + (window.scrollY / (height * 1.1)) * 0.82;
      const t = Math.min(0.94, Math.max(0.08, raw));
      gond.style.left = `${t * 100}%`;
      gond.style.top = `${14 + (5 - 14) * t}%`;
    };

    place();
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
    };
  }, []);

  return (
    <DataraFluidLayout tone="paper">
      <div className="datara-home" ref={homeRef}>
        <ExpeditionSprites />

        {/* ================= HERO ================= */}
        <section className="hero" id="top" aria-labelledby="hero-title">
          <TopoBackground tone="paper" />

          <div className="cable" aria-hidden="true" ref={cableRef}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <line
                x1="0"
                y1="14"
                x2="100"
                y2="5"
                stroke="#170C2B"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="gond" ref={gondRef}>
              <svg viewBox="0 0 48 58" width="44" height="53">
                <use href="#cabin" />
              </svg>
            </div>
          </div>

          <div className="wrap hero-in">
            <p className="eyebrow" data-hero style={{ '--d': '.05s' }}>
              DELTA presents · Data Science Department Fest 2027
            </p>

            <h1 className="mega" id="hero-title" data-hero style={{ '--d': '.12s' }}>
              <span className="sr-only">DATARA ’27</span>
              <span aria-hidden="true">
                {MEGA_LETTERS.map((letter, index) => (
                  <span
                    key={`${letter.char}-${index}`}
                    className="L"
                    data-t={letter.char}
                    style={{ '--c': letter.c, '--a': letter.a }}
                  >
                    {letter.char}
                  </span>
                ))}
              </span>
              <span className="badge" aria-hidden="true">
                <svg viewBox="0 0 200 200">
                  <defs>
                    <path
                      id="datara-ring"
                      d="M100 100m-82 0a82 82 0 1 1 164 0a82 82 0 1 1-164 0"
                    />
                  </defs>
                  <circle cx="100" cy="100" r="98" fill="#FFE02E" />
                  <circle
                    cx="100"
                    cy="100"
                    r="66"
                    fill="none"
                    stroke="#170C2B"
                    strokeWidth="1.5"
                    strokeDasharray="3 5"
                  />
                  <text>
                    <textPath href="#datara-ring">
                      BUILD ▲ RISE ▲ REACH BEYOND ▲ BUILD ▲ RISE ▲
                    </textPath>
                  </text>
                </svg>
              </span>
              <span className="badge-core" aria-hidden="true">
                ’27
              </span>
            </h1>

            <div className="hero-row">
              <div>
                <p className="tag3" data-hero style={{ '--d': '.3s' }}>
                  <b>Build.</b> <b>Rise.</b> <b>Reach beyond.</b>
                </p>
                <p className="lede" data-hero style={{ '--d': '.4s' }}>
                  A celebration of innovation, excellence and extraordinary experiences. Six stops
                  between 14 December and 23 January: one Main Day, one pro show, and a hackathon
                  that ends on a cable car.
                </p>
                <div className="actions" data-hero style={{ '--d': '.5s' }}>
                  <PrimaryButton to="/datara/events">
                    Explore events
                    <ArrowGlyph />
                  </PrimaryButton>
                  <SecondaryButton href="#departures" className="hero-ghost">
                    See the route
                  </SecondaryButton>
                </div>
              </div>

              <div data-hero style={{ '--d': '.45s' }}>
                <aside className="pass" aria-label="Boarding pass for DATARA ’27">
                  <div className="pass-main">
                    <div className="pass-head">
                      <span>Boarding pass</span>
                      <b>DATARA ’27</b>
                    </div>
                    <div className="pass-route">
                      <div>
                        <small>From</small>
                        <b>Base camp</b>
                        <span>14 DEC 2026</span>
                      </div>
                      <svg viewBox="0 0 84 38" aria-hidden="true">
                        <path
                          d="M2 30 82 8"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <g transform="translate(34,14)">
                          <use href="#cabin" width="16" height="19" />
                        </g>
                      </svg>
                      <div style={{ textAlign: 'right' }}>
                        <small>To</small>
                        <b>The summit</b>
                        <span>23 JAN 2027</span>
                      </div>
                    </div>
                    <div className="pass-grid">
                      <div>
                        <small>Main Day</small>
                        <b>16 Jan</b>
                      </div>
                      <div>
                        <small>Gate</small>
                        <b>CCE</b>
                      </div>
                      <div>
                        <small>HACKnSKY</small>
                        <b>22–23 Jan</b>
                      </div>
                    </div>
                    <PassCountdown />
                  </div>
                  <div className="pass-stub" aria-hidden="true">
                    <span>Admit one · Asia/Kolkata</span>
                    <div className="barcode" />
                  </div>
                </aside>
                <a className="cal" href={CALENDAR_URL} target="_blank" rel="noopener noreferrer">
                  + Add Main Day to calendar
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ================= TAPES ================= */}
        <div className="tapes" aria-hidden="true">
          <div className="tape t1">
            <div>
              <span>Build</span>
              <i>▲</i>
              <span>Rise</span>
              <i>▲</i>
              <span>Reach beyond</span>
              <i>▲</i>
              <span>DATARA ’27</span>
              <i>▲</i>
              <span>14 Dec – 23 Jan</span>
              <i>▲</i>
            </div>
            <div>
              <span>Build</span>
              <i>▲</i>
              <span>Rise</span>
              <i>▲</i>
              <span>Reach beyond</span>
              <i>▲</i>
              <span>DATARA ’27</span>
              <i>▲</i>
              <span>14 Dec – 23 Jan</span>
              <i>▲</i>
            </div>
          </div>
          <div className="tape t2">
            <div>
              <span>Department Day</span>
              <i>●</i>
              <span>DISHA ’27</span>
              <i>●</i>
              <span>Pro Show</span>
              <i>●</i>
              <span>HACKnSKY</span>
              <i>●</i>
              <span>Pre-events</span>
              <i>●</i>
            </div>
            <div>
              <span>Department Day</span>
              <i>●</i>
              <span>DISHA ’27</span>
              <i>●</i>
              <span>Pro Show</span>
              <i>●</i>
              <span>HACKnSKY</span>
              <i>●</i>
              <span>Pre-events</span>
              <i>●</i>
            </div>
          </div>
        </div>

        {/* ================= DEPARTURES ================= */}
        <section className="dep" id="departures" aria-labelledby="dep-title">
          <div className="wrap">
            <div className="dep-head" data-reveal>
              <div>
                <p className="eyebrow">Festival roadmap</p>
                <h2 className="h2" id="dep-title">
                  Departures
                </h2>
              </div>
              <p className="lede">
                Six stops from launch to summit. The board updates itself from today’s date.
              </p>
            </div>

            <div className="dep-countdown" data-reveal>
              <h2 className="dep-cd-title">Counting Down to Main Day</h2>
              <CountdownContainer />
            </div>

            <RoadmapContainer />
          </div>
        </section>

        {/* ================= HACKnSKY ================= */}
        <section className="hack" id="hacknsky" aria-labelledby="hack-title">
          <TopoBackground tone="ink" />
          <div className="wrap">
            <p className="eyebrow" data-reveal>
              Flagship · 22–23 January 2027
            </p>
            <h2 id="hack-title" aria-label="HACKnSKY" data-reveal>
              HACK<span className="hack-n">n</span>SKY
            </h2>

            <div className="hack-grid">
              <div data-reveal>
                <p className="tagline">{HACKNSKY_INFO.tagline}</p>
                <p className="desc">
                  A national-level overnight destination hackathon. Teams of two build through the
                  night at a forest resort, then the top ten ride a cable car to present their work
                  at the summit.
                </p>
                <div className="stats">
                  <div>
                    <b>₹50,000</b>
                    <span>Prize pool</span>
                  </div>
                  <div>
                    <b>20</b>
                    <span>Teams</span>
                  </div>
                  <div>
                    <b>2</b>
                    <span>Destinations</span>
                  </div>
                  <div>
                    <b>10</b>
                    <span>Finalists</span>
                  </div>
                </div>
                <div className="actions">
                  <PrimaryButton href={HACKNSKY_INFO.externalUrl} target="_blank" rel="noopener noreferrer">
                    <span className="sr-only">Visit </span>
                    hacknsky.in
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>
                  <SecondaryButton
                    href="https://www.hacknsky.in/register/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hack-ghost"
                  >
                    Register
                  </SecondaryButton>
                </div>
                <p className="reg">
                  <b>Registration</b>Opens 16 Dec · closes 2 Jan (Christ College, Luma) and 10 Jan
                  (other colleges, Unstop)
                </p>
              </div>

              <div data-reveal style={{ '--d': '.1s' }}>
                <div className="profile">
                  <div className="profile-head">
                    <span>Route profile</span>
                    <span>RiverEdge → Sky Storm</span>
                  </div>
                  <svg
                    viewBox="0 0 600 270"
                    role="img"
                    aria-label="Route profile: build overnight at RiverEdge Resort on Day 1, then ride the cable car up to Sky Storm on Day 2."
                  >
                    <defs>
                      <pattern
                        id="datara-hatch"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="8"
                          stroke="#A4E22B"
                          strokeOpacity=".35"
                          strokeWidth="1.5"
                        />
                      </pattern>
                    </defs>
                    <path
                      d="M0 230 C50 226 80 196 130 192 L230 190 C270 186 300 170 340 140 L470 60 C510 40 550 48 600 62 L600 270 L0 270Z"
                      fill="url(#datara-hatch)"
                    />
                    <path
                      className="pf-line"
                      d="M0 230 C50 226 80 196 130 192 L230 190 C270 186 300 170 340 140 L470 60 C510 40 550 48 600 62"
                      fill="none"
                      stroke="#A4E22B"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <line
                      x1="236"
                      y1="168"
                      x2="470"
                      y2="30"
                      stroke="#fff"
                      strokeWidth="2"
                      strokeDasharray="2 7"
                      strokeLinecap="round"
                    />
                    <g transform="translate(353,99)">
                      <use href="#cabin" x="-12" y="0" width="24" height="29" />
                    </g>
                    <circle cx="130" cy="192" r="8" fill="#FFE02E" stroke="#170C2B" strokeWidth="3" />
                    <circle cx="470" cy="60" r="8" fill="#E6177C" stroke="#170C2B" strokeWidth="3" />
                    <text className="pf-t" x="14" y="250">
                      Day 1 · overnight
                    </text>
                    <text className="pf-h" x="64" y="168">
                      Build
                    </text>
                    <text
                      className="pf-t"
                      x="296"
                      y="112"
                      transform="rotate(-30 296 112)"
                    >
                      Cable-car final
                    </text>
                    <text className="pf-h" x="400" y="26">
                      Rise
                    </text>
                    <text className="pf-t" x="486" y="90">
                      Day 2 · summit
                    </text>
                  </svg>
                  <div className="legs">
                    <div className="leg">
                      <p className="eyebrow">Day 1 · Build</p>
                      <h4>RiverEdge Resort, Athirapilly</h4>
                      <p>
                        Inauguration at 3 PM, hacking from 4 PM, then mentoring and checkpoint
                        reviews through the night.
                      </p>
                    </div>
                    <div className="leg l2">
                      <p className="eyebrow">Day 2 · Rise</p>
                      <h4>Sky Storm, Chalakudy</h4>
                      <p>
                        Finalists ride the cable car, present to the jury, and close with the
                        valedictory and prizes at 4 PM.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= EVENTS ================= */}
        <section className="events" id="events" aria-label="featured events">
          <div className="wrap">
            <div className="sec-head" data-reveal>
              <div>
                <p className="eyebrow">Highlights of DATARA ’27</p>
                <h2 className="h2" aria-label="featured events">
                  Four tickets
                  <br />
                  to the summit
                </h2>
              </div>
              <p className="lede">
                Recognition, entertainment and competition, from the pre-events to the Main Day
                stage.
              </p>
            </div>

            <div data-testid="datara-featured-events-grid" className="datara-events-grid">
              <EventCardsContainer
                featuredOnly
                emptyTitle="Featured Events To Be Announced"
                emptyDescription="Featured event highlights will appear here once published."
              />
            </div>

            <div className="plan" data-reveal>
              <div className="plan-head">
                <h3>Main Day flight plan</h3>
                <p>16 Jan 2027 · IST</p>
              </div>
              <div
                className="gantt"
                role="img"
                aria-label="Main Day timeline: Department Day and DISHA ’27 from 10 AM to 1 PM, Pro Show from 2 PM to 3:30 PM."
              >
                <div className="glines" />
                <div className="g">
                  <div className="bar a">
                    <span>Department Day</span>
                    <small>10:00 – 13:00</small>
                  </div>
                  <div className="bar c">
                    <span>Pro Show</span>
                    <small>14:00 – 15:30</small>
                  </div>
                </div>
                <div className="g">
                  <div className="bar b">
                    <span>DISHA ’27 · Women in Excellence</span>
                    <small>during Dept. Day</small>
                  </div>
                </div>
                <div className="ticks">
                  <i style={{ left: 0 }}>10 AM</i>
                  <i style={{ left: '18.18%' }}>11</i>
                  <i style={{ left: '36.36%' }}>12</i>
                  <i style={{ left: '54.55%' }}>1 PM</i>
                  <i style={{ left: '72.73%' }}>2</i>
                  <i style={{ left: '100%' }}>3:30</i>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= NOTICE BOARD ================= */}
        <section className="bulletin" id="notices" aria-labelledby="notices-title">
          <div className="wrap">
            <div className="sec-head" data-reveal>
              <div>
                <p className="eyebrow notice-eyebrow">Announcements</p>
                <h2 className="h2 notice-h2" id="notices-title">
                  Notice board
                </h2>
              </div>
            </div>
            <div className="notes">
              {INITIAL_ANNOUNCEMENTS.map((note, index) => (
                <article
                  key={note.id}
                  className={`note ${NOTE_SKINS[index % NOTE_SKINS.length]}`}
                  data-reveal
                  style={{ '--d': index === 1 ? '.08s' : '0s' }}
                >
                  <div className="tags">
                    {note.pinned && <span className="tag p">Pinned</span>}
                    <span className="tag">{note.category}</span>
                  </div>
                  <time dateTime={note.publishedAt}>
                    {new Date(`${note.publishedAt}T00:00:00`).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </time>
                  <h3>{note.title}</h3>
                  <p>{note.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================= ABOUT ================= */}
        <section className="about" id="about" aria-labelledby="about-title">
          <div className="wrap">
            <div className="about-top" data-reveal>
              <div>
                <p className="eyebrow">The people. The purpose. The vision.</p>
                <h2 className="h2" id="about-title" aria-label="about us">
                  Build. Rise.
                  <br />
                  Reach beyond.
                </h2>
              </div>
              <p>
                DATARA ’27 is the flagship department festival organised by DELTA. It brings
                together technology, recognition, creativity and celebration, through technical
                competitions, distinguished award ceremonies, live entertainment and an
                extraordinary destination hackathon.
              </p>
            </div>

            <div className="pillars">
              {ABOUT_PILLARS.map((pillar, index) => (
                <div
                  key={pillar.title}
                  className={`pillar p${index + 1}`}
                  data-reveal
                  style={{ '--d': `${index * 0.08}s` }}
                >
                  <span className="n">{PILLAR_STEPS[index]}</span>
                  <div>
                    <b>{pillar.title}</b>
                    <span className="s">{pillar.subtitle}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="orgs">
              <div className="org" data-reveal>
                <h3>Data Oriented Thinkers’ Association (DELTA)</h3>
                <p>
                  The student association of the Department of Computer Science and Engineering
                  (Data Science), dedicated to fostering innovation, technical excellence,
                  creativity and collaboration through meaningful learning experiences and
                  student-led initiatives.
                </p>
              </div>
              <div className="org" data-reveal style={{ '--d': '.08s' }}>
                <h3>Christ College of Engineering (Autonomous), Irinjalakuda</h3>
                <p>
                  Committed to academic excellence, innovation and holistic development. Through
                  experiential learning, technical initiatives and student-led programmes, the
                  institution empowers future engineers to create meaningful impact.
                </p>
              </div>
            </div>

            <div className="about-actions">
              <PrimaryButton to="/datara/about">
                Read Full Story &amp; Vision
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
            </div>
          </div>
        </section>

        {/* ================= TEAM ================= */}
        <section className="team" id="team" aria-labelledby="team-title">
          <div className="wrap">
            <div className="sec-head" data-reveal>
              <div>
                <p className="eyebrow">Crew manifest</p>
                <h2 className="h2" id="team-title">
                  Talk to a human
                </h2>
              </div>
              <p className="lede">
                Faculty and student coordinators leading DATARA ’27. Tap a tag to call.
              </p>
            </div>

            <h3 className="team-label">Faculty coordinators</h3>
            <div className="people fac">
              {FACULTY_COORDINATORS.map((person, index) => (
                <PersonCard
                  key={person.name}
                  person={person}
                  accent={{ c: 'var(--violet)', fg: '#fff' }}
                  delay={index === 0 ? '0s' : '.06s'}
                />
              ))}
            </div>

            <h3 className="team-label">Student coordinators</h3>
            <div className="people stu">
              {STUDENT_COORDINATORS.map((person, index) => (
                <PersonCard
                  key={person.name}
                  person={person}
                  accent={STUDENT_ACCENTS[index % STUDENT_ACCENTS.length]}
                  delay={`${index * 0.05}s`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ================= PARTNER ================= */}
        <section className="partner" id="partner" aria-labelledby="partner-title">
          <div className="wrap">
            <p className="eyebrow" data-reveal>
              Partnerships &amp; sponsorships
            </p>
            <h2 id="partner-title" data-reveal>
              Let’s build <span>together.</span>
            </h2>
            <p className="lead" data-reveal>
              Join us in empowering young innovators, celebrating excellence and creating
              extraordinary experiences.
            </p>
            <p className="tagrow" data-reveal>
              Sponsorships · Strategic collaborations · Institutional partnerships
            </p>
            <div className="actions" data-reveal>
              <PrimaryButton href="mailto:delta@cce.edu.in?subject=DATARA%20%E2%80%9927%20partnership">
                Partner with us
                <ArrowGlyph />
              </PrimaryButton>
              <SecondaryButton href="mailto:delta@cce.edu.in" className="partner-ghost">
                delta@cce.edu.in
              </SecondaryButton>
            </div>
          </div>
          <div className="stamp" aria-hidden="true">
            <span>
              Join
              <br />
              the
              <br />
              climb
            </span>
          </div>
        </section>
      </div>
    </DataraFluidLayout>
  );
}
