export type JobSource = "greenhouse" | "lever" | "ashby" | "adzuna" | "jsearch" | "demo" | "pasted";

export type JobPosting = {
  id: string;
  source: JobSource;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  description: string;
  salary: string;
  salaryMin: number | null;
  fresher: boolean;
  postedAt: string;
};

export type JobFilters = {
  query?: string;
  role?: string;
  location?: string;
  remote?: boolean;
  salaryMin?: number;
  fresher?: boolean;
};

export type RankedJob = JobPosting & {
  matchScore: number;
  why: string;
};
