import { ApplicationStatus, Engagement } from '../../applications/data/applications.types';

export type CountShare = {
  count: number;
  percentage: number;
};

export type StatusStat = {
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

export type PositionCategoryStats = {
  manager: CountShare;
  employee: CountShare;
  unspecified: CountShare;
};

export type ActivityStats = {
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
