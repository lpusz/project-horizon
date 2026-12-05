import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { formatDate, formatDateTime } from '../../applications/lib/dates';
import { formatFileSize } from '../../applications/lib/format';
import { DocumentsApi } from '../data/documents.api';
import { UserDocument, classifyDocument } from '../data/documents.types';
import { PdfThumbnailRenderer } from '../lib/pdf-thumbnail';

type PreviewState = 'idle' | 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-document-card',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-card.html',
})
export class DocumentCard {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly api = inject(DocumentsApi);
  private readonly pdfRenderer = inject(PdfThumbnailRenderer);
  private readonly destroyRef = inject(DestroyRef);

  readonly document = input.required<UserDocument>();
  readonly openApplication = output<string>();

  protected readonly formatDate = formatDate;
  protected readonly formatFileSize = formatFileSize;

  protected readonly presentation = computed(() => classifyDocument(this.document().contentType));
  protected readonly fileUrl = computed(() => {
    const doc = this.document();
    return this.api.fileUrl(doc.applicationId, doc.id, this.presentation().inlinePreview);
  });
  protected readonly uploadedDate = computed(() =>
    formatDateTime(this.document().createdAt).slice(0, 10),
  );

  protected readonly inView = signal(false);
  protected readonly previewState = signal<PreviewState>('idle');
  protected readonly pdfThumbnailUrl = signal<string | null>(null);

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.inView.set(true);
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            this.inView.set(true);
            observer.disconnect();
          }
        },
        { rootMargin: '160px' },
      );

      observer.observe(this.host.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    effect((onCleanup) => {
      const visible = this.inView();
      const kind = this.presentation().kind;
      const url = this.fileUrl();
      if (!visible) return;

      if (kind === 'image') {
        untracked(() => this.previewState.set('ready'));
        return;
      }

      if (kind !== 'pdf') return;

      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => this.loadPdfThumbnail(url, controller.signal));
    });
  }

  protected onImageError(): void {
    this.previewState.set('error');
  }

  private async loadPdfThumbnail(url: string, signal: AbortSignal): Promise<void> {
    this.previewState.set('loading');
    try {
      const dataUrl = await this.pdfRenderer.renderFirstPage(url, signal);
      if (signal.aborted) return;
      this.pdfThumbnailUrl.set(dataUrl);
      this.previewState.set('ready');
    } catch {
      if (signal.aborted) return;
      this.previewState.set('error');
    }
  }
}
