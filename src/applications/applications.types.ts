// Single source of truth for the enum values: the Drizzle enums, the Zod schemas and the
// types all derive from these. Declaration order is the process / scale order used for sorting.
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
export const FILE_TYPE_FILTERS = ['pdf', 'image', 'document'] as const;
export const FILE_SORT_FIELDS = ['uploadedAt', 'appliedOn'] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type Engagement = (typeof ENGAGEMENTS)[number];
export type PositionCategory = (typeof POSITION_CATEGORIES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type SortField = (typeof SORT_FIELDS)[number];
type SortOrder = 'asc' | 'desc';
export type AppliedPeriod = (typeof APPLIED_PERIODS)[number];
export type FileTypeFilter = (typeof FILE_TYPE_FILTERS)[number];
type FileSortField = (typeof FILE_SORT_FIELDS)[number];

export type ApplicationSummary = {
  id: string;
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  updatedAt: string;
};

export type ApplicationFields = {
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
};

export type ApplicationRecord = ApplicationFields & {
  id: string;
  reachedProcessAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ListQuery = {
  q?: string;
  sort: SortField;
  order: SortOrder;
  status?: ApplicationStatus[];
  engagement?: Engagement[];
  appliedPeriod?: AppliedPeriod;
};

export type HistoryEntry = {
  id: string;
  occurredOn: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};
export type ApplicationLink = {
  id: string;
  label: string;
  url: string;
  createdAt: string;
  updatedAt: string;
};
export type ApplicationFile = {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

export type UserApplicationFile = ApplicationFile & {
  applicationId: string;
  company: string;
  position: string;
  appliedOn: string;
  applicationStatus: ApplicationStatus;
};

export type UserFilesQuery = {
  q?: string;
  type?: FileTypeFilter[];
  sort: FileSortField;
  order: SortOrder;
};

export type UserFilesResponse = {
  items: UserApplicationFile[];
  totalCount: number;
};

export type ApplicationDetails = ApplicationRecord & {
  history: HistoryEntry[];
  links: ApplicationLink[];
  files: ApplicationFile[];
};
