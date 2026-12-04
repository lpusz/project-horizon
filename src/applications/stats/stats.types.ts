import type { ApplicationStatus, Engagement } from '../applications.types.js';

export type CountShare = {
  count: number;
  percentage: number;
};

type StatusStat = {
  status: ApplicationStatus;
  count: number;
  percentage: number;
};

export type EngagementConversion = {
  engagement: Engagement;
  total: number;
  reachedProcessCount: number;
  conversionRate: number;
};

type PositionCategoryStats = {
  manager: CountShare;
  employee: CountShare;
  unspecified: CountShare;
};

type ActivityStats = {
  last7Days: number;
  last30Days: number;
  noResponseOver14Days: number;
};

export type ApplicationStats = {
  currentState: {
    total: number;
    byStatus: StatusStat[];
    activity: ActivityStats;
    byPositionCategory: PositionCategoryStats;
  };
  effectiveness: {
    reachedProcess: CountShare;
    rejected: CountShare;
    noResponse: CountShare;
    byEngagement: EngagementConversion[];
  };
};

export type StatsDateCutoffs = {
  since7Days: string;
  since30Days: string;
  staleBefore14Days: string;
};

export type RawStatsCounts = {
  total: number;
  statusNoResponse: number;
  statusInProgress: number;
  statusOffer: number;
  statusRejected: number;
  statusClosed: number;
  last7Days: number;
  last30Days: number;
  noResponseOver14Days: number;
  categoryManager: number;
  categoryEmployee: number;
  categoryUnspecified: number;
  reachedProcess: number;
  engagementHighTotal: number;
  engagementHighReached: number;
  engagementMediumTotal: number;
  engagementMediumReached: number;
  engagementLowTotal: number;
  engagementLowReached: number;
};
