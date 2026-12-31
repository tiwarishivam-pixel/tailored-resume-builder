import type { JobPosting } from "./types";

export const MOCK_JOBS: JobPosting[] = [
  {
    id: "demo_paylane_sde",
    source: "demo",
    title: "Software Engineer, New Grad",
    company: "Paylane",
    location: "Mumbai, India",
    remote: false,
    url: "https://jobs.onesheet.demo/paylane-sde-new-grad",
    salary: "INR 12-16 LPA",
    salaryMin: 1200000,
    fresher: true,
    postedAt: "2026-12-20",
    description: `Software Engineer, New Grad — Paylane, Mumbai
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
  {
    id: "demo_backend_intern",
    source: "demo",
    title: "Backend Engineering Intern",
    company: "Harborstack",
    location: "Remote, India",
    remote: true,
    url: "https://jobs.onesheet.demo/harborstack-backend-intern",
    salary: "INR 40,000 per month",
    salaryMin: 480000,
    fresher: true,
    postedAt: "2026-12-18",
    description: `Backend Engineering Intern — Harborstack, Remote India
We are looking for a fresher or intern who can help build APIs and data jobs.

Must have:
- Programming in TypeScript, Java, or Python
- SQL and relational databases
- Git
- Interest in backend services

Nice to have:
- Node.js
- REST API projects
- Clear written communication

Responsibilities:
- Implement API endpoints with the team
- Write SQL queries and simple reports
- Fix bugs and add tests`,
  },
  {
    id: "demo_frontend_intern",
    source: "demo",
    title: "Frontend Developer Intern",
    company: "Nimbuscart",
    location: "Bengaluru, India",
    remote: false,
    url: "https://jobs.onesheet.demo/nimbuscart-frontend-intern",
    salary: "INR 25,000 per month",
    salaryMin: 300000,
    fresher: true,
    postedAt: "2026-12-16",
    description: `Frontend Developer Intern — Nimbuscart, Bengaluru
Join a campus hiring batch to build the shopper web app.

Must have:
- React or similar frontend experience
- JavaScript or TypeScript
- Git
- HTML and CSS

Nice to have:
- Next.js
- Internship or project experience
- Clear written communication

Responsibilities:
- Build UI screens from existing designs
- Fix bugs on the storefront
- Work with the team on weekly releases`,
  },
  {
    id: "demo_fleetly_backend",
    source: "demo",
    title: "Senior Backend Engineer",
    company: "Fleetly",
    location: "Bengaluru, India",
    remote: false,
    url: "https://jobs.onesheet.demo/fleetly-senior-backend",
    salary: "INR 40-55 LPA",
    salaryMin: 4000000,
    fresher: false,
    postedAt: "2026-12-12",
    description: `Senior Backend Engineer — Fleetly, Bengaluru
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
  {
    id: "demo_data_analyst",
    source: "demo",
    title: "Data Analyst, Fresher",
    company: "Ledgerbay",
    location: "Mumbai, India",
    remote: false,
    url: "https://jobs.onesheet.demo/ledgerbay-data-analyst",
    salary: "INR 6-8 LPA",
    salaryMin: 600000,
    fresher: true,
    postedAt: "2026-12-14",
    description: `Data Analyst, Fresher — Ledgerbay, Mumbai
We are hiring a fresher analyst to support weekly business reviews.

Must have:
- SQL
- Spreadsheets
- Clear written communication
- Interest in reporting

Nice to have:
- Python
- Dashboard projects
- Internship experience

Responsibilities:
- Write SQL for internal reports
- Prepare weekly metric summaries
- Check data quality with the team`,
  },
  {
    id: "demo_growth_marketing",
    source: "demo",
    title: "Growth Marketing Manager",
    company: "Basketly",
    location: "Mumbai, India",
    remote: false,
    url: "https://jobs.onesheet.demo/basketly-growth-marketing",
    salary: "INR 18-24 LPA",
    salaryMin: 1800000,
    fresher: false,
    postedAt: "2026-12-10",
    description: `Growth Marketing Manager — Basketly, Mumbai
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
  {
    id: "demo_product_design",
    source: "demo",
    title: "Product Designer",
    company: "Kiteform",
    location: "Remote, India",
    remote: true,
    url: "https://jobs.onesheet.demo/kiteform-product-designer",
    salary: "INR 14-20 LPA",
    salaryMin: 1400000,
    fresher: false,
    postedAt: "2026-12-11",
    description: `Product Designer — Kiteform, Remote India
Design flows for a B2B operations product.

Must have:
- Product design portfolio
- Figma
- User research
- Interaction design

Nice to have:
- Design systems
- B2B SaaS experience
- Prototyping

Responsibilities:
- Turn research notes into flows and screens
- Partner with engineering on shipped UI
- Maintain the design system`,
  },
  {
    id: "demo_qa_fresher",
    source: "demo",
    title: "QA Engineer, New Grad",
    company: "Stackmint",
    location: "Pune, India",
    remote: false,
    url: "https://jobs.onesheet.demo/stackmint-qa-new-grad",
    salary: "INR 5-7 LPA",
    salaryMin: 500000,
    fresher: true,
    postedAt: "2026-12-09",
    description: `QA Engineer, New Grad — Stackmint, Pune
We are hiring a new-grad QA engineer for web and API testing.

Must have:
- Manual testing basics
- SQL
- Git
- Clear bug reports

Nice to have:
- API testing projects
- JavaScript
- Internship experience

Responsibilities:
- Write test cases for new features
- Log bugs with steps to reproduce
- Check fixes with the engineering team`,
  },
];

export function mockJobByUrl(url: string): JobPosting | null {
  const normalized = url.trim().replace(/\/$/, "");
  return MOCK_JOBS.find((job) => job.url === normalized) ?? null;
}
