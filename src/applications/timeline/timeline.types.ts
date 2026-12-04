import type { ApplicationStatus, Engagement } from '../applications.types.js';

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

export type TimelineQuery = {
  includeFinished: boolean;
  status?: ApplicationStatus[];
  engagement?: Engagement[];
};
