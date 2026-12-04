import { Injectable } from '@nestjs/common';
import { StatsRepository } from './stats.repository.js';
import type {
  ApplicationStats,
  CountShare,
  EngagementConversion,
  RawStatsCounts,
  StatsDateCutoffs,
} from './stats.types.js';

// One decimal place keeps rates readable and avoids floating-point noise; 0/0 resolves safely to 0.
const percentage = (part: number, total: number): number =>
  total === 0 ? 0 : Math.round((part / total) * 1000) / 10;

const countShare = (count: number, total: number): CountShare => ({
  count,
  percentage: percentage(count, total),
});

const engagementRow = (
  engagement: EngagementConversion['engagement'],
  total: number,
  reachedProcessCount: number,
): EngagementConversion => ({
  engagement,
  total,
  reachedProcessCount,
  conversionRate: percentage(reachedProcessCount, total),
});

function utcDateDaysAgo(now: Date, days: number): string {
  const shifted = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days),
  );
  return shifted.toISOString().slice(0, 10);
}

function buildCutoffs(now: Date): StatsDateCutoffs {
  return {
    since7Days: utcDateDaysAgo(now, 7),
    since30Days: utcDateDaysAgo(now, 30),
    staleBefore14Days: utcDateDaysAgo(now, 14),
  };
}

function toCurrentState(raw: RawStatsCounts): ApplicationStats['currentState'] {
  const { total } = raw;
  return {
    total,
    byStatus: [
      { status: 'no_response', ...countShare(raw.statusNoResponse, total) },
      { status: 'in_progress', ...countShare(raw.statusInProgress, total) },
      { status: 'offer', ...countShare(raw.statusOffer, total) },
      { status: 'rejected', ...countShare(raw.statusRejected, total) },
      { status: 'closed', ...countShare(raw.statusClosed, total) },
    ],
    activity: {
      last7Days: raw.last7Days,
      last30Days: raw.last30Days,
      noResponseOver14Days: raw.noResponseOver14Days,
    },
    byPositionCategory: {
      manager: countShare(raw.categoryManager, total),
      employee: countShare(raw.categoryEmployee, total),
      unspecified: countShare(raw.categoryUnspecified, total),
    },
  };
}

function toEffectiveness(
  raw: RawStatsCounts,
): ApplicationStats['effectiveness'] {
  const { total } = raw;
  return {
    reachedProcess: countShare(raw.reachedProcess, total),
    rejected: countShare(raw.statusRejected, total),
    noResponse: countShare(raw.statusNoResponse, total),
    byEngagement: [
      engagementRow('high', raw.engagementHighTotal, raw.engagementHighReached),
      engagementRow(
        'medium',
        raw.engagementMediumTotal,
        raw.engagementMediumReached,
      ),
      engagementRow('low', raw.engagementLowTotal, raw.engagementLowReached),
    ],
  };
}

function toApplicationStats(raw: RawStatsCounts): ApplicationStats {
  return {
    currentState: toCurrentState(raw),
    effectiveness: toEffectiveness(raw),
  };
}

@Injectable()
export class StatsService {
  constructor(private readonly repository: StatsRepository) {}

  async getForUser(
    userId: string,
    now = new Date(),
  ): Promise<ApplicationStats> {
    const raw = await this.repository.aggregateForUser(
      userId,
      buildCutoffs(now),
    );
    return toApplicationStats(raw);
  }
}
