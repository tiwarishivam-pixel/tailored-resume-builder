import type { Profile } from "./schema";

export const SAMPLE_PROFILES: Record<string, { label: string; blurb: string; profile: Profile }> = {
  fresher: {
    label: "Fresher developer",
    blurb: "Final-year student in Mumbai with internships, projects, and hackathons.",
    profile: {
      contact: {
        fullName: "Ananya Sharma",
        email: "ananya.sharma@email.com",
        phone: "+91 98765 43210",
        location: "Mumbai, India",
        linkedin: "linkedin.com/in/ananyasharma",
        github: "github.com/ananyasharma",
        portfolio: "",
        website: "",
      },
      summary:
        "Final-year Computer Engineering student at VJTI Mumbai. Built campus tools and interned on a payments dashboard. Looking for a software engineering role.",
      education: [
        {
          id: "edu_vjti",
          school: "Veermata Jijabai Technological Institute",
          degree: "B.Tech",
          field: "Computer Engineering",
          start: "2023",
          end: "2027",
          gpa: "8.6 CGPA",
          location: "Mumbai",
          highlights: ["Coursework: Data Structures, DBMS, Operating Systems, Computer Networks"],
        },
      ],
      experience: [
        {
          id: "exp_paydash",
          company: "NimbusPay",
          title: "Software Engineering Intern",
          location: "Mumbai",
          start: "May 2026",
          end: "Jul 2026",
          bullets: [
            "Built a React dashboard used by 12 operations analysts to review failed UPI payments.",
            "Wrote SQL queries that cut the daily reconciliation report from 40 minutes to 8 minutes.",
            "Fixed 9 bugs in the refund workflow after pairing with the backend team.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_campus",
          name: "CampusKart",
          role: "Full-stack developer",
          start: "2025",
          end: "2026",
          url: "github.com/ananyasharma/campuskart",
          tech: ["Next.js", "PostgreSQL", "TypeScript"],
          bullets: [
            "Shipped a campus marketplace used by 340 students to list textbooks and hostel items.",
            "Added search and filters that reduced time-to-find a listing from about 2 minutes to 20 seconds in user tests.",
          ],
        },
        {
          id: "proj_attend",
          name: "Attendly",
          role: "Developer",
          start: "2025",
          end: "2025",
          url: "",
          tech: ["Python", "Flask", "SQLite"],
          bullets: [
            "Built a QR attendance app for a 60-student lab section.",
            "Exported weekly CSV reports for the faculty coordinator.",
          ],
        },
      ],
      skills: [
        { id: "sk_lang", category: "Languages", items: ["Python", "Java", "TypeScript", "SQL"] },
        { id: "sk_web", category: "Web", items: ["React", "Next.js", "HTML", "CSS"] },
        { id: "sk_tools", category: "Tools", items: ["Git", "PostgreSQL", "Linux"] },
      ],
      achievements: [
        {
          id: "ach_sih",
          title: "Smart India Hackathon campus finalist",
          date: "2025",
          description: "Led a 4-person team that built a flood-alert prototype for Mumbai wards.",
        },
        {
          id: "ach_code",
          title: "VJTI coding club coordinator",
          date: "2025",
          description: "Ran weekly practice sessions for 25 juniors.",
        },
      ],
      certifications: [
        {
          id: "cert_sql",
          name: "SQL for Data Science",
          issuer: "Coursera",
          date: "2025",
        },
      ],
      extras: [
        {
          id: "ex_lang",
          label: "Languages",
          items: ["English", "Hindi", "Marathi"],
        },
      ],
    },
  },
  experienced: {
    label: "Experienced engineer",
    blurb: "Backend engineer with six years of product and platform work.",
    profile: {
      contact: {
        fullName: "Rohan Mehta",
        email: "rohan.mehta@email.com",
        phone: "+91 99887 76655",
        location: "Bengaluru, India",
        linkedin: "linkedin.com/in/rohanmehta",
        github: "github.com/rohanmehta",
        portfolio: "",
        website: "",
      },
      summary:
        "Backend engineer with 6 years building payment and logistics APIs. Owns service reliability, mentoring, and delivery for high-volume Indian consumer products.",
      education: [
        {
          id: "edu_nit",
          school: "NIT Trichy",
          degree: "B.Tech",
          field: "Electronics and Communication",
          start: "2014",
          end: "2018",
          gpa: "8.1 CGPA",
          location: "Tiruchirappalli",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_ship",
          company: "Shiprocket",
          title: "Senior Software Engineer",
          location: "Bengaluru",
          start: "2022",
          end: "Present",
          bullets: [
            "Led the rewrite of the shipment-tracking API that serves 1.8 million requests a day.",
            "Cut p95 latency from 420 ms to 160 ms by adding Redis caching and query indexes.",
            "Mentored 3 engineers and ran the on-call rotation for the tracking squad.",
            "Introduced contract tests that reduced production incidents from 7 to 2 per quarter.",
          ],
        },
        {
          id: "exp_razor",
          company: "Razorpay",
          title: "Software Engineer",
          location: "Bengaluru",
          start: "2019",
          end: "2022",
          bullets: [
            "Built payout reconciliation jobs that processed 250,000 records each night.",
            "Added idempotency keys to the refund API, stopping duplicate refunds in retry storms.",
            "Wrote runbooks and dashboards used by the payments support team.",
          ],
        },
        {
          id: "exp_infy",
          company: "Infosys",
          title: "Systems Engineer",
          location: "Pune",
          start: "2018",
          end: "2019",
          bullets: [
            "Maintained a Java batch pipeline for a banking client.",
            "Automated a weekly deployment checklist that saved the team 3 hours each release.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_queue",
          name: "OpenQueue",
          role: "Maintainer",
          start: "2023",
          end: "Present",
          url: "github.com/rohanmehta/openqueue",
          tech: ["Go", "Redis"],
          bullets: ["Published a small Redis-backed job queue used by 40 GitHub stars."],
        },
      ],
      skills: [
        { id: "sk_lang", category: "Languages", items: ["Go", "Java", "Python", "SQL"] },
        { id: "sk_back", category: "Backend", items: ["REST APIs", "PostgreSQL", "Redis", "Kafka"] },
        { id: "sk_ops", category: "Operations", items: ["AWS", "Docker", "Grafana", "On-call"] },
      ],
      achievements: [
        {
          id: "ach_award",
          title: "Shiprocket engineering award",
          date: "2024",
          description: "Recognised for the tracking API rewrite.",
        },
      ],
      certifications: [
        {
          id: "cert_aws",
          name: "AWS Certified Developer – Associate",
          issuer: "Amazon Web Services",
          date: "2023",
        },
      ],
      extras: [],
    },
  },
  marketing: {
    label: "Marketing specialist",
    blurb: "Growth marketer with campaign, content, and analytics experience.",
    profile: {
      contact: {
        fullName: "Priya Nair",
        email: "priya.nair@email.com",
        phone: "+91 97654 32109",
        location: "Mumbai, India",
        linkedin: "linkedin.com/in/priyanair",
        github: "",
        portfolio: "priyanair.work",
        website: "",
      },
      summary:
        "Growth marketer with 4 years running acquisition and lifecycle campaigns for consumer apps in India. Combines content, paid media, and weekly reporting.",
      education: [
        {
          id: "edu_nm",
          school: "Narsee Monjee College",
          degree: "BMS",
          field: "Marketing",
          start: "2017",
          end: "2020",
          gpa: "",
          location: "Mumbai",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_grow",
          company: "UrbanCompany",
          title: "Growth Marketing Manager",
          location: "Gurugram",
          start: "2023",
          end: "Present",
          bullets: [
            "Owned Meta and Google campaigns with a monthly spend of ₹18 lakh.",
            "Lifted signup-to-first-booking conversion from 11% to 16% with a 5-email onboarding series.",
            "Built a weekly Looker dashboard used by the city growth leads.",
          ],
        },
        {
          id: "exp_cont",
          company: "Nykaa",
          title: "Content Marketing Executive",
          location: "Mumbai",
          start: "2020",
          end: "2023",
          bullets: [
            "Wrote 80 product stories and buying guides for skincare launches.",
            "Grew organic blog sessions from 40,000 to 95,000 a month over 18 months.",
            "Coordinated influencer briefs with 12 beauty creators.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_news",
          name: "Campus newsletter",
          role: "Editor",
          start: "2019",
          end: "2020",
          url: "",
          tech: ["Mailchimp"],
          bullets: ["Grew a student newsletter to 1,200 subscribers."],
        },
      ],
      skills: [
        { id: "sk_mkt", category: "Marketing", items: ["Paid social", "SEO", "Email", "Content strategy"] },
        { id: "sk_an", category: "Analytics", items: ["Google Analytics", "Looker", "Excel"] },
        { id: "sk_tools", category: "Tools", items: ["Meta Ads", "Google Ads", "Canva"] },
      ],
      achievements: [
        {
          id: "ach_camp",
          title: "Festive campaign lead",
          date: "2024",
          description: "Ran the Diwali acquisition push that delivered 22,000 installs.",
        },
      ],
      certifications: [
        {
          id: "cert_ga",
          name: "Google Analytics Certification",
          issuer: "Google",
          date: "2022",
        },
      ],
      extras: [
        {
          id: "ex_lang",
          label: "Languages",
          items: ["English", "Hindi", "Malayalam"],
        },
      ],
    },
  },
};

export const SAMPLE_JDS: Record<string, { label: string; url: string; text: string }> = {
  fresher: {
    label: "SDE intern / new grad",
    url: "https://example.com/jobs/sde-new-grad",
    text: `Software Engineer, New Grad — Paylane, Mumbai
We are hiring a new-grad software engineer to build merchant dashboards and payment tools.

Must have:
- Strong programming in TypeScript or Java
- React or similar frontend experience
- SQL and relational databases
- Git

Nice to have:
- Next.js
- Internship experience with payments or fintech
- Clear written communication

Responsibilities:
- Ship dashboard features used by operations teams
- Write SQL for internal reports
- Fix bugs and add tests with the team`,
  },
  experienced: {
    label: "Senior backend engineer",
    url: "https://example.com/jobs/senior-backend",
    text: `Senior Backend Engineer — Fleetly, Bengaluru
Own high-volume tracking and logistics APIs.

Must have:
- 5+ years backend experience
- Go or Java
- PostgreSQL
- Redis or similar caching
- Experience reducing latency and owning on-call

Nice to have:
- Kafka
- AWS
- Mentoring engineers

Responsibilities:
- Design and operate APIs that serve millions of requests
- Improve reliability and observability
- Mentor mid-level engineers`,
  },
  marketing: {
    label: "Growth marketing manager",
    url: "https://example.com/jobs/growth-marketing",
    text: `Growth Marketing Manager — Basketly, Mumbai
Drive acquisition and activation for a grocery app.

Must have:
- Paid social and Google Ads
- Email lifecycle campaigns
- Conversion reporting
- 3+ years marketing experience

Nice to have:
- Consumer app growth in India
- Looker or similar dashboards
- SEO and content

Responsibilities:
- Own campaign budgets and weekly performance reviews
- Improve signup and first-order conversion
- Partner with product on onboarding experiments`,
  },
};
