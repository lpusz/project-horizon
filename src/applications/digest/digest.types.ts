import type {
  ApplicationStatus,
  EmploymentType,
  Engagement,
  PositionCategory,
  WorkMode,
} from '../applications.types.js';

const DIGEST_SIGNALS = [
  'new_in_window',
  'active_in_window',
  'upcoming_event',
  'follow_up_window',
  'stale_no_response',
  'silent_in_progress',
  'closed_in_window',
] as const;

export type DigestSignal = (typeof DIGEST_SIGNALS)[number];

const DIGEST_TIMELINE_EVENT_TYPES = [
  'applied',
  'history_entry',
  'upcoming_event',
] as const;

export type DigestTimelineEventType =
  (typeof DIGEST_TIMELINE_EVENT_TYPES)[number];

export type DigestMeta = {
  generatedAt: string;
  referenceDate: string;
  referenceWeekday: string;
  window: {
    days: number;
    fromDate: string;
    toDate: string;
  };
};

export type DigestSummary = {
  totalApplications: number;
  activeCount: number;
  byStatus: Record<ApplicationStatus, number>;
  windowActivity: {
    newApplicationsCount: number;
    historyEntriesCount: number;
    reachedProcessCount: number;
    finishedCount: number;
  };
  attentionSignals: {
    followUpWindowCount: number;
    staleNoResponseCount: number;
    silentInProgressCount: number;
  };
};

export type DigestLink = {
  label: string;
  url: string;
};

export type DigestHistoryEntry = {
  occurredOn: string;
  content: string;
  isInWindow: boolean;
};

export type DigestApplication = {
  id: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  engagement: Engagement;
  appliedOn: string;
  daysSinceApplied: number;
  reachedProcessAt: string | null;
  positionCategory: PositionCategory | null;
  salary: number | null;
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  jobUrl: string | null;
  notes: string;
  jobDescription?: string;
  links: DigestLink[];
  lastActivityOn: string;
  daysSinceLastActivity: number;
  signals: DigestSignal[];
  history: DigestHistoryEntry[];
};

export type DigestTimelineEvent = {
  occurredOn: string;
  type: DigestTimelineEventType;
  applicationId: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  content: string | null;
};

export type DigestResponse = {
  meta: DigestMeta;
  summary: DigestSummary;
  applications: DigestApplication[];
  recentTimeline: DigestTimelineEvent[];
};

export type DigestQuery = {
  days: number;
  staleAfterDays: number;
  includeJobDescriptions: boolean;
};

export type DigestStatusCounts = {
  total: number;
  no_response: number;
  in_progress: number;
  offer: number;
  rejected: number;
  closed: number;
  reachedProcessInWindow: number;
};

export type RawDigestApplication = {
  id: string;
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
  reachedProcessAt: Date | null;
};

export type RawDigestHistoryEntry = {
  applicationId: string;
  occurredOn: string;
  content: string;
};

export type RawDigestLink = {
  applicationId: string;
  label: string;
  url: string;
};

export type RawDigestData = {
  counts: DigestStatusCounts;
  applications: RawDigestApplication[];
  history: RawDigestHistoryEntry[];
  links: RawDigestLink[];
};
