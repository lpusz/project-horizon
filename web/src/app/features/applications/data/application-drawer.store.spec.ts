import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApplicationsApi } from './applications.api';
import { ApplicationDrawerStore } from './application-drawer.store';
import { ApplicationDetails, ApplicationInput } from './applications.types';

const input: ApplicationInput = {
  company: 'Acme Corp',
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
  status: 'no_response',
  engagement: 'medium',
  positionCategory: null,
  salary: null,
  employmentTypes: [],
  workModes: [],
  jobUrl: null,
  jobDescription: '',
  notes: '',
};
const details = (id = 'a1'): ApplicationDetails => ({
  ...input,
  id,
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-01-05T10:00:00.000Z',
  history: [],
  links: [],
  files: [],
});

describe('ApplicationDrawerStore', () => {
  const api = {
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    addHistory: vi.fn(),
    fileUrl: vi.fn(),
  };
  let store: ApplicationDrawerStore;

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.get.mockReturnValue(of(details()));
    TestBed.configureTestingModule({
      providers: [ApplicationDrawerStore, { provide: ApplicationsApi, useValue: api }],
    });
    store = TestBed.inject(ApplicationDrawerStore);
  });

  it('starts closed', () => {
    expect(store.mode()).toBe('closed');
    expect(store.isOpen()).toBe(false);
  });

  it('opens an application for viewing and loads its details', () => {
    store.openView('a1');
    expect(store.mode()).toBe('view');
    expect(store.state()).toBe('ready');
    expect(store.details()?.id).toBe('a1');
  });

  it('opens straight into edit mode', () => {
    store.openEdit('a1');
    expect(store.mode()).toBe('edit');
    expect(store.details()?.id).toBe('a1');
  });

  it('reports a failed load and retries it', () => {
    api.get.mockReturnValueOnce(throwError(() => new Error('down')));
    store.openView('a1');
    expect(store.state()).toBe('error');
    store.retry();
    expect(store.state()).toBe('ready');
  });

  it('opens create mode without details', () => {
    store.openCreate();
    expect(store.mode()).toBe('create');
    expect(store.details()).toBeNull();
  });

  it('saves a new application, then shows it and signals a change', () => {
    api.create.mockReturnValue(of(details('new')));
    store.openCreate();
    store.save(input).subscribe();
    expect(api.create).toHaveBeenCalledWith(input);
    expect(store.mode()).toBe('view');
    expect(store.details()?.id).toBe('new');
    expect(store.changes()).toBe(1);
    expect(store.saving()).toBe(false);
  });

  it('updates an open application when saving in edit mode', () => {
    api.update.mockReturnValue(of(details()));
    store.openEdit('a1');
    store.save(input).subscribe();
    expect(api.update).toHaveBeenCalledWith('a1', input);
  });

  it('leaves edit mode untouched when saving fails', () => {
    api.update.mockReturnValue(throwError(() => new Error('400')));
    store.openEdit('a1');
    let failed = false;
    store.save(input).subscribe({ error: () => (failed = true) });
    expect(failed).toBe(true);
    expect(store.mode()).toBe('edit');
    expect(store.saving()).toBe(false);
    expect(store.changes()).toBe(0);
  });

  it('cancelling an edit returns to view, cancelling a create closes', () => {
    store.openEdit('a1');
    store.cancelEdit();
    expect(store.mode()).toBe('view');
    store.openCreate();
    store.cancelEdit();
    expect(store.mode()).toBe('closed');
  });

  it('adding a history entry refreshes the details and signals a change', () => {
    api.addHistory.mockReturnValue(of({}));
    store.openView('a1');
    api.get.mockReturnValue(
      of({
        ...details(),
        history: [
          { id: 'h1', occurredOn: '2026-01-06', content: 'Call', createdAt: '', updatedAt: '' },
        ],
      }),
    );
    store.addHistory({ occurredOn: '2026-01-06', content: 'Call' }).subscribe();
    expect(api.addHistory).toHaveBeenCalledWith('a1', {
      occurredOn: '2026-01-06',
      content: 'Call',
    });
    expect(store.details()?.history).toHaveLength(1);
    expect(store.changes()).toBe(1);
  });

  describe('refresh', () => {
    it('in view mode replaces the details without a loading state', () => {
      store.openView('a1');
      api.get.mockReturnValue(of({ ...details(), notes: 'fresh' }));
      store.refresh();
      expect(store.details()?.notes).toBe('fresh');
      expect(store.state()).toBe('ready');
    });

    it('in edit or create mode sends no request', () => {
      store.openEdit('a1');
      api.get.mockClear();
      store.refresh();
      expect(api.get).not.toHaveBeenCalled();
      store.openCreate();
      store.refresh();
      expect(api.get).not.toHaveBeenCalled();
      store.close();
      store.refresh();
      expect(api.get).not.toHaveBeenCalled();
    });

    it('a failed refresh keeps the shown details', () => {
      store.openView('a1');
      api.get.mockReturnValue(throwError(() => new Error('down')));
      store.refresh();
      expect(store.details()?.id).toBe('a1');
      expect(store.state()).toBe('ready');
      expect(store.mode()).toBe('view');
    });
  });

  describe('late refresh responses', () => {
    const stale = () => {
      store.openView('a1');
      const late = new Subject<ApplicationDetails>();
      api.get.mockReturnValueOnce(late);
      store.refresh();
      return late;
    };

    it('do not overwrite details saved in the meantime', () => {
      const late = stale();
      store.startEdit();
      api.update.mockReturnValue(of({ ...details(), notes: 'saved' }));
      store.save(input).subscribe();
      expect(store.mode()).toBe('view');
      late.next({ ...details(), notes: 'stale' });
      expect(store.details()?.notes).toBe('saved');
    });

    it('are ignored after starting an edit', () => {
      const late = stale();
      store.startEdit();
      late.next({ ...details(), notes: 'stale' });
      expect(store.details()?.notes).toBe('');
    });

    it('are ignored after closing', () => {
      const late = stale();
      store.close();
      late.next(details());
      expect(store.details()).toBeNull();
    });

    it('are ignored after opening another application', () => {
      const late = stale();
      api.get.mockReturnValue(of(details('b2')));
      store.openView('b2');
      late.next({ ...details(), notes: 'stale' });
      expect(store.details()?.id).toBe('b2');
    });
  });
});
