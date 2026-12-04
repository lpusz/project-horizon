export const APPLICATION_STATUSES = [
  'no_response',
  'in_progress',
  'offer',
  'rejected',
  'closed',
] as const;
export const ENGAGEMENTS = ['low', 'medium', 'high'] as const;
export const POSITION_CATEGORIES = ['employee', 'manager'] as const;
export const EMPLOYMENT_TYPES = ['uop', 'b2b'] as const;
export const WORK_MODES = ['onsite', 'hybrid', 'remote'] as const;
export const SORT_FIELDS = [
  'appliedOn',
  'company',
  'position',
  'status',
  'engagement',
  'updatedAt',
] as const;
export const APPLIED_PERIODS = [
  'all',
  'last_7d',
  'last_30d',
  'last_90d',
  'older_than_14d',
  'older_than_30d',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type Engagement = (typeof ENGAGEMENTS)[number];
export type PositionCategory = (typeof POSITION_CATEGORIES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type SortField = (typeof SORT_FIELDS)[number];
export type SortOrder = 'asc' | 'desc';
export type AppliedPeriod = (typeof APPLIED_PERIODS)[number];

export interface ApplicationFilters {
  status: ApplicationStatus[];
  engagement: Engagement[];
  appliedPeriod: AppliedPeriod;
}

export interface ApplicationSummary {
  id: string;
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  updatedAt: string;
}

export interface ApplicationInput {
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  positionCategory: PositionCategory | null;
  salary: number | null;
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  jobUrl: string | null;
  jobDescription: string;
  notes: string;
}

export interface HistoryEntry {
  id: string;
  occurredOn: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationLink {
  id: string;
  label: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationFile {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ApplicationDetails extends ApplicationInput {
  id: string;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
  links: ApplicationLink[];
  files: ApplicationFile[];
}

export interface ListParams {
  q: string;
  sort: SortField;
  order: SortOrder;
  status: ApplicationStatus[];
  engagement: Engagement[];
  appliedPeriod: AppliedPeriod;
}

export interface HistoryInput {
  occurredOn: string;
  content: string;
}

export interface LinkInput {
  label: string;
  url: string;
}
