import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { StatisticsApi } from './statistics.api';
import { ApplicationStats } from './statistics.types';

describe('StatisticsApi', () => {
  let api: StatisticsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(StatisticsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('requests GET /api/applications/stats', () => {
    let received: ApplicationStats | undefined;
    api.get().subscribe((res) => (received = res));

    const req = http.expectOne('/api/applications/stats');
    expect(req.request.method).toBe('GET');

    const payload: ApplicationStats = {
      currentState: {
        total: 1,
        byStatus: [{ status: 'in_progress', count: 1, percentage: 100 }],
        activity: { last7Days: 1, last30Days: 1, noResponseOver14Days: 0 },
        byPositionCategory: {
          manager: { count: 1, percentage: 100 },
          employee: { count: 0, percentage: 0 },
          unspecified: { count: 0, percentage: 0 },
        },
      },
      effectiveness: {
        reachedProcess: { count: 1, percentage: 100 },
        rejected: { count: 0, percentage: 0 },
        noResponse: { count: 0, percentage: 0 },
        byEngagement: [
          { engagement: 'high', total: 1, reachedProcessCount: 1, conversionRate: 100 },
        ],
      },
    };
    req.flush(payload);
    expect(received).toEqual(payload);
  });
});
