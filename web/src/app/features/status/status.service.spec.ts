import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { STATUS_TIMEOUT_MS, StatusService } from './status.service';

describe('StatusService', () => {
  let service: StatusService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StatusService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StatusService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('refresh() sets both checks to checking and requests health and ready', () => {
    service.refresh();

    expect(service.backend()).toBe('checking');
    expect(service.database()).toBe('checking');
    expect(service.isChecking()).toBe(true);
    http.expectOne('/api/health');
    http.expectOne('/api/ready');
  });

  it('maps 200 responses to ok', () => {
    service.refresh();
    http.expectOne('/api/health').flush({ status: 'ok' });
    http.expectOne('/api/ready').flush({ status: 'ok' });

    expect(service.backend()).toBe('ok');
    expect(service.database()).toBe('ok');
    expect(service.isChecking()).toBe(false);
  });

  it('maps 503 from /api/ready to error while the backend stays ok', () => {
    service.refresh();
    http.expectOne('/api/health').flush({ status: 'ok' });
    http
      .expectOne('/api/ready')
      .flush({ status: 'error' }, { status: 503, statusText: 'Service Unavailable' });

    expect(service.backend()).toBe('ok');
    expect(service.database()).toBe('error');
  });

  it('maps a 502 from the proxy to error for both checks', () => {
    service.refresh();
    http.expectOne('/api/health').flush('', { status: 502, statusText: 'Bad Gateway' });
    http.expectOne('/api/ready').flush('', { status: 502, statusText: 'Bad Gateway' });

    expect(service.backend()).toBe('error');
    expect(service.database()).toBe('error');
  });

  it('maps a network error to error', () => {
    service.refresh();
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    http.expectOne('/api/ready').error(new ProgressEvent('error'));

    expect(service.backend()).toBe('error');
    expect(service.database()).toBe('error');
  });

  it('maps a request that exceeds STATUS_TIMEOUT_MS to error', () => {
    vi.useFakeTimers();
    service.refresh();
    http.expectOne('/api/health');
    http.expectOne('/api/ready');

    vi.advanceTimersByTime(STATUS_TIMEOUT_MS);

    expect(service.backend()).toBe('error');
    expect(service.database()).toBe('error');
    expect(service.isChecking()).toBe(false);
  });

  it('a second refresh() cancels the first requests so late answers are ignored', () => {
    service.refresh();
    const firstHealth = http.expectOne('/api/health');
    const firstReady = http.expectOne('/api/ready');

    service.refresh();

    expect(firstHealth.cancelled).toBe(true);
    expect(firstReady.cancelled).toBe(true);
    http.expectOne('/api/health').flush({ status: 'ok' });
    http.expectOne('/api/ready').flush({ status: 'ok' });
    expect(service.backend()).toBe('ok');
    expect(service.database()).toBe('ok');
  });
});
