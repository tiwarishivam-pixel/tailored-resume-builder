import type { Profile } from "./schema";

export type Fixture = {
  id: string;
  label: string;
  profile: Profile;
  jd: string;
};

export const FIXTURES: Fixture[] = [
  {
    id: "fresher-dev",
    label: "Fresher developer",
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
      summary: "Final-year Computer Engineering student at VJTI Mumbai. Built campus tools and interned on a payments dashboard.",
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
          highlights: ["Coursework covered Data Structures, DBMS, and Computer Networks."],
        },
      ],
      experience: [
        {
          id: "exp_pay",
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
          id: "proj_kart",
          name: "CampusKart",
          role: "Full-stack developer",
          start: "2025",
          end: "2026",
          url: "github.com/ananyasharma/campuskart",
          tech: ["Next.js", "PostgreSQL", "TypeScript"],
          bullets: [
            "Shipped a campus marketplace used by 340 students to list textbooks.",
            "Added search that cut time-to-find a listing from 2 minutes to 20 seconds in user tests.",
          ],
        },
      ],
      skills: [
        { id: "sk_lang", category: "Languages", items: ["Python", "Java", "TypeScript", "SQL"] },
        { id: "sk_web", category: "Web", items: ["React", "Next.js", "Git"] },
      ],
      achievements: [
        {
          id: "ach_sih",
          title: "Smart India Hackathon campus finalist",
          date: "2025",
          description: "Led a 4-person team that built a flood-alert prototype.",
        },
      ],
      certifications: [{ id: "cert_sql", name: "SQL for Data Science", issuer: "Coursera", date: "2025" }],
      extras: [{ id: "ex_lang", label: "Languages", items: ["English", "Hindi", "Marathi"] }],
    },
    jd: `Software Engineer, New Grad — Paylane, Mumbai
We are hiring a new-grad software engineer.
Must have: TypeScript or Java, React, SQL, Git.
Nice to have: Next.js, internship in payments.
Responsibilities: ship dashboard features, write SQL reports, fix bugs with the team.`,
  },
  {
    id: "senior-engineer",
    label: "Senior engineer",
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
      summary: "Backend engineer with 6 years building payment and logistics APIs.",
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
            "Cut p95 latency from 420 ms to 160 ms by adding Redis caching.",
            "Mentored 3 engineers and ran the on-call rotation.",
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
            "Built payout jobs that processed 250000 records each night.",
            "Added idempotency keys to the refund API.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_q",
          name: "OpenQueue",
          role: "Maintainer",
          start: "2023",
          end: "Present",
          url: "github.com/rohanmehta/openqueue",
          tech: ["Go", "Redis"],
          bullets: ["Published a Redis-backed job queue."],
        },
      ],
      skills: [
        { id: "sk_lang", category: "Languages", items: ["Go", "Java", "SQL"] },
        { id: "sk_back", category: "Backend", items: ["PostgreSQL", "Redis", "AWS"] },
      ],
      achievements: [],
      certifications: [{ id: "cert_aws", name: "AWS Certified Developer Associate", issuer: "Amazon", date: "2023" }],
      extras: [],
    },
    jd: `Senior Backend Engineer — Fleetly, Bengaluru
Must have: 5 years backend, Go or Java, PostgreSQL, Redis, on-call experience.
Nice to have: AWS, mentoring.
Responsibilities: design high-volume APIs, improve latency, mentor engineers.`,
  },
  {
    id: "data-ml",
    label: "Data and ML",
    profile: {
      contact: {
        fullName: "Meera Iyer",
        email: "meera.iyer@email.com",
        phone: "+91 98111 22334",
        location: "Hyderabad, India",
        linkedin: "linkedin.com/in/meeraiyer",
        github: "github.com/meeraiyer",
        portfolio: "",
        website: "",
      },
      summary: "Data scientist with 3 years on ranking and forecasting models for retail.",
      education: [
        {
          id: "edu_iit",
          school: "IIT Hyderabad",
          degree: "M.Tech",
          field: "Data Science",
          start: "2019",
          end: "2021",
          gpa: "",
          location: "Hyderabad",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_flip",
          company: "Flipkart",
          title: "Data Scientist",
          location: "Bengaluru",
          start: "2021",
          end: "Present",
          bullets: [
            "Built a ranking model that lifted click-through rate from 4.1 percent to 5.0 percent.",
            "Wrote Python feature pipelines on Spark for 20 million product rows.",
            "Added weekly SQL reports for the category team.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_forecast",
          name: "Demand notebook",
          role: "Author",
          start: "2022",
          end: "2023",
          url: "",
          tech: ["Python", "pandas"],
          bullets: ["Shipped a forecast notebook used by 6 planners."],
        },
      ],
      skills: [
        { id: "sk_ml", category: "Methods", items: ["Python", "SQL", "pandas", "scikit-learn"] },
      ],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Data Scientist — RetailAI, Hyderabad
Must have: Python, SQL, ranking or forecasting experience, pandas.
Nice to have: Spark.
Responsibilities: build models, write feature pipelines, report results to category leads.`,
  },
  {
    id: "marketing",
    label: "Marketing",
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
      summary: "Growth marketer with 4 years on acquisition and lifecycle campaigns.",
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
          id: "exp_uc",
          company: "UrbanCompany",
          title: "Growth Marketing Manager",
          location: "Gurugram",
          start: "2023",
          end: "Present",
          bullets: [
            "Owned Meta and Google campaigns with a monthly spend of 18 lakh rupees.",
            "Lifted signup-to-booking conversion from 11 percent to 16 percent.",
            "Built a weekly Looker dashboard for city leads.",
          ],
        },
        {
          id: "exp_nykaa",
          company: "Nykaa",
          title: "Content Marketing Executive",
          location: "Mumbai",
          start: "2020",
          end: "2023",
          bullets: ["Grew organic blog sessions from 40000 to 95000 a month."],
        },
      ],
      projects: [],
      skills: [
        { id: "sk_mkt", category: "Marketing", items: ["Paid social", "SEO", "Email", "Google Ads"] },
        { id: "sk_an", category: "Analytics", items: ["Looker", "Excel"] },
      ],
      achievements: [],
      certifications: [{ id: "cert_ga", name: "Google Analytics Certification", issuer: "Google", date: "2022" }],
      extras: [],
    },
    jd: `Growth Marketing Manager — Basketly, Mumbai
Must have: paid social, Google Ads, email campaigns, conversion reporting.
Nice to have: Looker.
Responsibilities: own campaign budgets and improve signup conversion.`,
  },
  {
    id: "sales",
    label: "Sales",
    profile: {
      contact: {
        fullName: "Arjun Desai",
        email: "arjun.desai@email.com",
        phone: "+91 90000 11223",
        location: "Pune, India",
        linkedin: "linkedin.com/in/arjundesai",
        github: "",
        portfolio: "",
        website: "",
      },
      summary: "B2B sales executive selling HR software to mid-market companies in India.",
      education: [
        {
          id: "edu_sp",
          school: "Symbiosis Pune",
          degree: "BBA",
          field: "Business",
          start: "2016",
          end: "2019",
          gpa: "",
          location: "Pune",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_darwin",
          company: "Darwinbox",
          title: "Account Executive",
          location: "Pune",
          start: "2021",
          end: "Present",
          bullets: [
            "Closed 14 new logos worth 2.4 crore rupees in annual contract value.",
            "Ran discovery calls with HR heads at 60 companies.",
            "Kept a Salesforce pipeline of 40 active deals.",
          ],
        },
      ],
      projects: [],
      skills: [{ id: "sk_sales", category: "Sales", items: ["Salesforce", "Discovery calls", "Negotiation"] }],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Account Executive — PeopleStack, Pune
Must have: B2B sales, Salesforce, discovery calls, quota history.
Nice to have: HR software experience.
Responsibilities: own a pipeline and close mid-market deals.`,
  },
  {
    id: "design",
    label: "Design",
    profile: {
      contact: {
        fullName: "Sara Khan",
        email: "sara.khan@email.com",
        phone: "+91 98200 44556",
        location: "Mumbai, India",
        linkedin: "linkedin.com/in/sarakhan",
        github: "",
        portfolio: "sarakhan.design",
        website: "",
      },
      summary: "Product designer for consumer apps, focused on onboarding and checkout flows.",
      education: [
        {
          id: "edu_nid",
          school: "National Institute of Design",
          degree: "B.Des",
          field: "Communication Design",
          start: "2015",
          end: "2019",
          gpa: "",
          location: "Ahmedabad",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_swiggy",
          company: "Swiggy",
          title: "Product Designer",
          location: "Bengaluru",
          start: "2021",
          end: "Present",
          bullets: [
            "Redesigned the checkout flow and cut drop-off from 28 percent to 19 percent.",
            "Shipped a design system used by 8 product squads.",
            "Ran 12 usability tests on the onboarding screens.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_case",
          name: "Checkout case study",
          role: "Designer",
          start: "2024",
          end: "2024",
          url: "sarakhan.design",
          tech: ["Figma"],
          bullets: ["Published a case study of the checkout redesign."],
        },
      ],
      skills: [{ id: "sk_des", category: "Design", items: ["Figma", "User research", "Design systems"] }],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Product Designer — Cartly, Mumbai
Must have: Figma, checkout or onboarding work, usability tests.
Nice to have: design systems.
Responsibilities: design flows, test them, and ship with engineers.`,
  },
  {
    id: "finance",
    label: "Finance",
    profile: {
      contact: {
        fullName: "Kabir Shah",
        email: "kabir.shah@email.com",
        phone: "+91 98198 77665",
        location: "Mumbai, India",
        linkedin: "linkedin.com/in/kabirshah",
        github: "",
        portfolio: "",
        website: "",
      },
      summary: "Equity research analyst covering Indian consumer companies.",
      education: [
        {
          id: "edu_nmims",
          school: "NMIMS",
          degree: "MBA",
          field: "Finance",
          start: "2018",
          end: "2020",
          gpa: "",
          location: "Mumbai",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_kotak",
          company: "Kotak Institutional Equities",
          title: "Research Analyst",
          location: "Mumbai",
          start: "2020",
          end: "Present",
          bullets: [
            "Covered 8 consumer stocks and published 30 notes.",
            "Built Excel models for revenue and margin forecasts.",
            "Wrote a note that flagged a 12 percent margin miss before results.",
          ],
        },
      ],
      projects: [],
      skills: [{ id: "sk_fin", category: "Finance", items: ["Excel", "Financial modeling", "Equity research"] }],
      achievements: [],
      certifications: [{ id: "cert_cfa", name: "CFA Level II", issuer: "CFA Institute", date: "2023" }],
      extras: [],
    },
    jd: `Equity Research Associate — Harbor Capital, Mumbai
Must have: financial modeling, Excel, equity research notes.
Nice to have: CFA.
Responsibilities: update models and write company notes.`,
  },
  {
    id: "ops",
    label: "Operations",
    profile: {
      contact: {
        fullName: "Neha Gupta",
        email: "neha.gupta@email.com",
        phone: "+91 98989 12121",
        location: "Delhi, India",
        linkedin: "linkedin.com/in/nehagupta",
        github: "",
        portfolio: "",
        website: "",
      },
      summary: "Operations manager for last-mile delivery in North India.",
      education: [
        {
          id: "edu_du",
          school: "Delhi University",
          degree: "B.Com",
          field: "Commerce",
          start: "2014",
          end: "2017",
          gpa: "",
          location: "Delhi",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_delhivery",
          company: "Delhivery",
          title: "Operations Manager",
          location: "Delhi",
          start: "2019",
          end: "Present",
          bullets: [
            "Ran a hub that handled 18000 parcels a day.",
            "Cut failed deliveries from 9 percent to 6 percent by changing the evening route plan.",
            "Hired and trained 40 delivery associates.",
          ],
        },
      ],
      projects: [],
      skills: [{ id: "sk_ops", category: "Operations", items: ["Route planning", "Excel", "Vendor management"] }],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Operations Manager — Parcelly, Delhi
Must have: hub operations, route planning, team hiring.
Nice to have: Excel reporting.
Responsibilities: run daily volume and reduce failed deliveries.`,
  },
  {
    id: "switcher",
    label: "Career switcher",
    profile: {
      contact: {
        fullName: "Dev Patel",
        email: "dev.patel@email.com",
        phone: "+91 97111 33445",
        location: "Ahmedabad, India",
        linkedin: "linkedin.com/in/devpatel",
        github: "github.com/devpatel",
        portfolio: "",
        website: "",
      },
      summary: "Mechanical engineer moving into software after two years of self-built web tools.",
      education: [
        {
          id: "edu_nirma",
          school: "Nirma University",
          degree: "B.Tech",
          field: "Mechanical Engineering",
          start: "2016",
          end: "2020",
          gpa: "",
          location: "Ahmedabad",
          highlights: [],
        },
      ],
      experience: [
        {
          id: "exp_lnt",
          company: "Larsen and Toubro",
          title: "Graduate Engineer",
          location: "Vadodara",
          start: "2020",
          end: "2023",
          bullets: [
            "Tracked site progress for a plant project with 120 workers.",
            "Built an Excel tracker that cut the weekly status report from 5 hours to 1 hour.",
          ],
        },
      ],
      projects: [
        {
          id: "proj_parts",
          name: "Parts desk",
          role: "Developer",
          start: "2024",
          end: "2025",
          url: "github.com/devpatel/parts-desk",
          tech: ["Python", "Flask", "SQL"],
          bullets: [
            "Built a Flask app that tracks spare parts for a 30-person workshop.",
            "Wrote SQL queries for low-stock alerts.",
          ],
        },
      ],
      skills: [{ id: "sk_sw", category: "Software", items: ["Python", "Flask", "SQL", "Git"] }],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Junior Software Engineer — WorkshopOS, Ahmedabad
Must have: Python, SQL, Git, a shipped project.
Nice to have: Flask.
Responsibilities: build internal tools and fix data bugs. We are hiring career switchers with real projects.`,
  },
  {
    id: "sparse",
    label: "Sparse profile",
    profile: {
      contact: {
        fullName: "Isha Rao",
        email: "isha.rao@email.com",
        phone: "",
        location: "Chennai, India",
        linkedin: "",
        github: "",
        portfolio: "",
        website: "",
      },
      summary: "Final-year student looking for a first internship.",
      education: [
        {
          id: "edu_anna",
          school: "Anna University",
          degree: "B.E.",
          field: "Information Technology",
          start: "2023",
          end: "2027",
          gpa: "",
          location: "Chennai",
          highlights: [],
        },
      ],
      experience: [],
      projects: [
        {
          id: "proj_notes",
          name: "Class notes site",
          role: "Student",
          start: "2025",
          end: "2025",
          url: "",
          tech: ["HTML", "CSS"],
          bullets: ["Built a static site that hosts notes for one lab course."],
        },
      ],
      skills: [{ id: "sk_basic", category: "Basics", items: ["HTML", "CSS", "Python"] }],
      achievements: [],
      certifications: [],
      extras: [],
    },
    jd: `Software Intern — Harbor Labs, Chennai
Must have: Python or HTML, a student project, willingness to learn.
Nice to have: CSS.
Responsibilities: help the team fix small bugs and write simple pages. This is an intern role.`,
  },
];
