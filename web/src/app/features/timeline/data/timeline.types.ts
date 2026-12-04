import { ApplicationStatus, Engagement } from '../../applications/data/applications.types';

export type TimelineHistoryEntry = {
  id: string;
  occurredOn: string;
  content: string;
};

export type TimelineApplication = {
  id: string;
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  reachedProcessAt: string | null;
  updatedAt: string;
  history: TimelineHistoryEntry[];
};

export type TimelineResponse = {
  items: TimelineApplication[];
  totalApplications: number;
};

export type TimelineQueryParams = {
  includeFinished?: boolean;
  status?: ApplicationStatus[];
  engagement?: Engagement[];
};

export type TimelineZoom = 'day' | 'week' | 'month';
export type TimelinePreset = 'all_active' | 'follow_up' | 'stale' | 'in_progress';
export type TimelineSortMode = 'appliedOn' | 'urgency';
export type NoResponsePhase = 'waiting' | 'follow_up' | 'stale';
