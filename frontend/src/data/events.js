const shortMonths = {
  January: 'Jan',
  February: 'Feb',
  March: 'Mar',
  April: 'Apr',
  May: 'May',
  June: 'Jun',
  July: 'Jul',
  August: 'Aug',
  September: 'Sep',
  October: 'Oct',
  November: 'Nov',
  December: 'Dec'
};

export function formatEventDate(value) {
  if (!value || !/^\d+\s+\w+/.test(value)) {
    return value;
  }

  const normalized = value.replace(/\s*[–—]\s*/g, ' - ');
  const parts = normalized.split(' - ');
  const first = parts[0].replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, (month) => shortMonths[month]);
  const second = parts[1]?.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, (month) => shortMonths[month]);

  if (!second) {
    return first;
  }

  const year = second.match(/\b\d{4}\b/)?.[0];
  const firstWithYear = year && !/\b\d{4}\b/.test(first) ? `${first} ${year}` : first;
  return `${firstWithYear} - ${second}`;
}

export const events = [
  {
    slug: 'agentic-ai-product-build-sprint',
    title: 'AGENTIC AI PRODUCT BUILD SPRINT',
    subtitle: 'Department of Computer Science and Engineering (Data Science)',
    status: 'Completed',
    date: '8 August 2026 – 17 August 2026',
    submissionDeadline: '17 August 2026',
    location: 'Christ College of Engineering (Autonomous), Irinjalakuda',
    tagline: 'An immersive AI product-building journey that introduced participants to Agentic AI through an industry-led workshop, followed by a virtual product development sprint.',
    blurb: 'The Agentic AI Product Build Sprint is the flagship technical event of the Department of Computer Science and Engineering (Data Science), designed as a complete product-building journey. The event combined an industry-led Agentic AI workshop with a virtual product build sprint, giving participants the opportunity to learn emerging AI concepts, identify real-world problems, develop AI-powered solutions, and submit their final project.',
    audience: 'Students interested in Artificial Intelligence, Agentic AI, innovation, and product development',
    format: 'Offline Industry Workshop + Virtual Product Build Sprint',
    teamPortal: true,
    teamPortalClosed: true,

    formatDetails: [
      {
        title: 'Industry Workshop (Phase 1)',
        date: '8 August 2026',
        description: 'An offline, full-day Agentic AI workshop led by industry expert Mr. Alosh Denny.'
      },
      {
        title: 'Product Build Sprint (Phase 2)',
        date: '10 August 2026 – 17 August 2026',
        description: 'A virtual product development sprint where teams build AI-powered solutions. Schedule adjusted for S3/S5 series exams.'
      },
      {
        title: 'Final Project Submission',
        date: '17 August 2026',
        description: 'Single final submission consisting of GitHub Repository URL and Project Presentation PPT/PPTX.'
      }
    ],

    overview: [
      'The Agentic AI Product Build Sprint is the first flagship technical event of the Department of Computer Science and Engineering (Data Science), designed as a complete product-building journey.',
      'The event combined an industry-led Agentic AI workshop with a virtual product build sprint, giving 12 participant teams the opportunity to learn emerging AI concepts, identify real-world problems, develop AI-powered solutions, and present their working software.'
    ],

    workshopSchedule: [
      { time: '9:00 AM', title: 'Registration & Onboarding', description: 'Participant registration, check-in, and onboarding.' },
      { time: '9:30 AM', title: 'Agentic AI Workshop Begins', description: 'Industry-led workshop covering Agentic AI concepts, practical applications, and AI-powered product development.' },
      { time: '11:00 AM – 11:10 AM', title: 'Refreshment Break', description: 'Short break for networking and refreshments.' },
      { time: '11:10 AM – 1:00 PM', title: 'Workshop Continues', description: 'Hands-on learning and exploration of Agentic AI and modern AI technologies.' },
      { time: '1:15 PM', title: 'Lunch Break', description: 'Midday meal and informal discussion.' },
      { time: '2:00 PM', title: 'Pre-Activities for Product Build Sprint', description: 'Team formation, Problem statement release, Event guidelines, and Product sprint flow.' },
      { time: '3:30 PM', title: 'Workshop Day Concludes', description: 'Tea and snacks followed by the conclusion of the offline workshop.' }
    ],

    buildSprintInfo: {
      date: '10 August – 17 August 2026',
      description: 'Participants worked in teams to develop their AI products. The sprint timeline was updated from the original schedule to accommodate the series examination schedules of S3 and S5 participants, ensuring a smooth and focused working period leading to the final deadline on 17 August 2026.',
      submissionRequirements: [
        'GitHub Repository URL containing the full source code and documentation.',
        'Project Presentation file (.ppt or .pptx format).'
      ]
    },

    teamStructure: {
      summary: 'The sprint consists of 12 teams (TEAM01 to TEAM12), with participants working collaboratively to solve real-world problems using Agentic AI frameworks.',
      focusAreas: [
        'Problem identification',
        'Ideation & Architecture',
        'Agentic AI integration',
        'Software implementation',
        'Final presentation & code submission'
      ]
    },

    resourcePerson: {
      name: 'Mr. Alosh Denny',
      role: 'AI Consultant / AGI Developer',
      image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881195/v4zlxc1fuymtqaer6ess.jpg',
      bio: 'Mr. Alosh Denny is an AI/AGI developer from Thrissur, Kerala, with expertise spanning Embedded IoT, Robotics, and Generative AI.',
      highlights: [
        'NVIDIA Certified Associate in AI Infrastructure & Operations with experience working with emerging AI technologies and large-scale AI models.',
        'Contributed to open-source large models including Sarvam 30B and 105B, and has been involved in research with multiple publications.',
        'Notable experience in robotics, securing World Rank 11 in the European Rover Challenge 2023 and 2024 in Kielce, Poland.',
        'Served as the resource person for the offline Agentic AI Workshop, providing participants with practical insights and industry-oriented guidance on Agentic AI and AI-powered product development.'
      ]
    },

    whyParticipate: [
      'Learn directly from an industry expert',
      'Gain hands-on exposure to Agentic AI',
      'Build a portfolio-ready AI product',
      'Work collaboratively in teams',
      'Solve real-world problems',
      'Experience an end-to-end product development journey'
    ],

    highlights: [
      { label: 'Prize Pool', value: '₹5,000' },
      { label: 'Registration Fee', value: '₹150 per participant' },
      { label: 'Participants', value: '36' },
      { label: 'Teams', value: '12' },
      { label: 'Final Submission', value: '17 August 2026' }
    ],

    awards: [
      {
        title: 'First Prize',
        team: 'Team MentoraX',
        members: ['Alan Jaison (S3 CSDS)', 'Navaneeth K R (S3 CSDS)', 'Irine Milton (S5 CS)'],
        project: 'MentoraX – Agentic AI Teacher Assistant',
        description: 'An AI-powered teaching assistant that automates assignment evaluation, rubric-based grading, personalized feedback, result delivery, and class-level analytics while keeping teachers in control of final decisions.',
        image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881177/fgxechuc2wqjosihstxu.png'
      },
      {
        title: 'First Runner-Up',
        team: 'Team InternX',
        members: ['Jefin (S3 CS)', 'Trimil (S3 CSDS)', 'Vimal (S5 CS)'],
        project: 'InternX – AI Internship Agent',
        description: 'An autonomous AI agent that helps students discover suitable internships by analyzing profiles, checking eligibility, ranking opportunities, assisting with applications, and tracking their application journey.',
        image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881177/reb9witvyp64yutvz5gh.png'
      }
    ],

    philosophy: 'Not Just a Hackathon. A Product Journey.',

    days: [
      {
        slug: 'workshop-day',
        label: 'Phase 1',
        title: 'Offline Industry Workshop',
        summary: 'Full-day offline Agentic AI workshop led by industry expert Mr. Alosh Denny at Christ College of Engineering on 8 August 2026.',
        sections: [
          {
            title: 'Schedule & Flow',
            type: 'list',
            items: [
              '9:00 AM – Registration & Onboarding',
              '9:30 AM – Agentic AI Workshop Begins',
              '11:00 AM – Refreshment Break',
              '11:10 AM – Workshop Continues',
              '1:15 PM – Lunch Break',
              '2:00 PM – Pre-Activities for Product Build Sprint',
              '3:30 PM – Workshop Day Concludes'
            ]
          },
          {
            title: 'Resource Person',
            type: 'paragraph',
            content: 'Mr. Alosh Denny (AI Consultant / AGI Developer, NVIDIA Certified Associate, World Rank 11 in European Rover Challenge).'
          }
        ]
      },
      {
        slug: 'product-build-sprint',
        label: 'Phase 2',
        title: 'Virtual Product Build Sprint',
        summary: 'A virtual build sprint where 12 teams develop AI-powered products from 10 to 17 August 2026, leading to final submission on 17 August 2026.',
        sections: [
          {
            title: 'Sprint Highlights',
            type: 'checklist',
            items: [
              'Team-based software development with Agentic AI integration.',
              'Timeline adjusted to accommodate S3 & S5 series examinations.',
              'Single final project submission (GitHub Repo + Presentation PPT) on 17 August 2026.'
            ]
          }
        ]
      }
    ]
  },
  {
    slug: 'first-step',
    title: 'FIRST STEP',
    subtitle: 'DELTA presents a first-year learning series',
    status: 'Completed',
    date: '15 September – 23 September 2026',
    location: 'Christ College of Engineering (Autonomous), Irinjalakuda',
    tagline: 'A series of 3 workshops and 1 competition designed to help first-year students learn, explore, and build.',
    blurb: 'FIRST STEP is a DELTA initiative for first-year students, created to build the skills, confidence, and curiosity needed to take their first steps into technology and innovation.',
    audience: 'First-year students',
    format: '3 Workshops + 1 Competition',
    poster: {
      image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881186/cbakcnpcem6fd0ogjaug.png',
      alt: 'First Step event poster'
    },
    gallery: [
      {
        image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881186/xjsxgwgmksby7jcewqyp.png',
        alt: 'First Commit workshop poster',
        label: 'Workshop 01 / First Commit'
      },
      {
        image: '/assets/github-workshop-poster.png',
        alt: 'First Step workshop poster for Web Development and AI',
        label: 'Workshop 02 / First Prompt'
      }
    ],
    series: [
      {
        label: 'Workshop 01',
        title: 'FIRST COMMIT',
        slug: 'first-commit',
        date: '15 September 2026',
        time: '2:30 PM – 3:30 PM',
        description: 'An interactive introduction to Git and GitHub, designed to help first-year students take their first step into collaborative development.',
        status: 'Completed'
      },
      {
        label: 'Workshop 02',
        title: 'FIRST PROMPT',
        slug: 'first-prompt',
        date: '23 September 2026',
        time: '2:30 PM – 4:30 PM',
        description: 'An interactive introduction to web development and AI, designed to help students turn ideas into working websites.',
        status: 'Upcoming'
      },
      {
        label: 'Workshop 03',
        title: 'To Be Announced',
        slug: 'workshop-03',
        description: 'The third workshop in the First Step series will be announced soon.',
        status: 'Upcoming'
      },
      {
        label: 'Competition',
        title: 'FIRST STEP COMPETITION',
        slug: 'first-step-competition',
        description: 'The First Step series competition will be announced soon.',
        status: 'Upcoming'
      }
    ],
    overview: [
      'FIRST STEP is curated by DELTA to empower first-year students with practical skills, confidence, and exposure to technology and innovation.',
      'FIRST COMMIT marks the beginning of the series with a focused Git and GitHub workshop.'
    ],
    highlights: [
      { label: 'Workshops', value: '3' },
      { label: 'Competition', value: '1' },
      { label: 'Audience', value: 'First Years' },
      { label: 'First Workshop', value: 'Completed' }
    ],
    philosophy: 'Your first commit. Your first step. Your journey begins here.',
    days: [
      {
        slug: 'first-commit',
        label: 'Workshop 01',
        title: 'FIRST COMMIT',
        summary: 'An interactive introduction to Git and GitHub, designed to help first-year students take their first step into collaborative development.',
        poster: {
          image: 'https://res.cloudinary.com/dt9kum1nb/image/upload/v1789881186/xjsxgwgmksby7jcewqyp.png',
          alt: 'First Commit workshop poster'
        },
        workshopMedia: {
          type: 'video',
          src: 'https://res.cloudinary.com/dt9kum1nb/video/upload/v1789881238/l4uwpug4mmghx8cw2cqv.mp4',
          alt: 'First Commit workshop overview'
        },
        sections: [
          {
            title: 'Workshop Outcome',
            type: 'checklist',
            items: [
              'Introduction to Git and version control',
              'Getting started with GitHub',
              'Creating and managing repositories',
              'Commits, push, pull, and clone',
              'Branches and basic GitHub collaboration',
              'Building and managing a first repository'
            ]
          },
          {
            title: 'Resource Persons',
            type: 'paragraph',
            items: ['Alen Babu - S3 CSDS', 'Sreehari C M - S3 CSDS']
          }
        ]
      },
      {
        slug: 'first-prompt',
        label: 'Workshop 02',
        title: 'FIRST PROMPT',
        summary: 'An interactive introduction to web development and AI, designed to help students turn ideas into working websites.',
        poster: {
          image: '/assets/github-workshop-poster.png',
          alt: 'First Prompt workshop poster'
        },
        sections: [
          { title: 'Details', type: 'paragraph', items: ['23 September 2026', '2:30 PM – 4:30 PM', 'Status: Upcoming'] }
        ]
      },
      {
        slug: 'workshop-03',
        label: 'Workshop 03',
        title: 'TO BE ANNOUNCED',
        summary: 'The third workshop in the First Step series will be announced soon.',
        sections: [
          { title: 'Details', type: 'paragraph', items: ['More details will be announced soon.'] }
        ]
      },
      {
        slug: 'first-step-competition',
        label: 'Competition',
        title: 'FIRST STEP COMPETITION',
        summary: 'A competition connected to the First Step learning series will be announced soon.',
        sections: [
          { title: 'Details', type: 'paragraph', items: ['Competition format and dates will be announced soon.'] }
        ]
      }
    ]
  },
  {
    slug: 'delta-inauguration',
    title: 'DELTA INAUGURATION',
    subtitle: 'The beginning of the Data Oriented Thinkers’ Association',
    status: 'Completed',
    date: 'Completed before the Agentic AI results announcement',
    location: 'Christ College of Engineering (Autonomous), Irinjalakuda',
    tagline: 'The inauguration of DELTA, the student association for the Department of Computer Science and Engineering (Data Science).',
    blurb: 'This event page will document the inauguration of DELTA and its beginning as a space for students to learn, build, collaborate, and explore data-oriented technology.',
    audience: 'DELTA members, students, and faculty',
    format: 'Inauguration Ceremony',
    overview: [
      'DELTA is the Data Oriented Thinkers’ Association of the Department of Computer Science and Engineering (Data Science) at Christ College of Engineering (Autonomous), Irinjalakuda.',
      'The club inauguration has been completed and took place before the Agentic AI Product Build Sprint results were announced. Official event media can be added to the gallery when available.'
    ],
    highlights: [
      { label: 'Event Type', value: 'Inauguration' },
      { label: 'Department', value: 'CSDS' },
      { label: 'Status', value: 'Completed' }
    ]
  }
];
