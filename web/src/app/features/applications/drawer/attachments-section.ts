import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { ApplicationFile, ApplicationLink } from '../data/applications.types';
import { formatDateTime } from '../lib/dates';
import { formatFileSize } from '../lib/format';

export const ACCEPTED_FILES = '.pdf,.png,.jpg,.jpeg,.webp,.docx,.odt';
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const HTTP_URL = /^https?:\/\/\S+$/i;

type ErrorKey = 'error' | 'fileTooLarge' | 'fileTypeNotAllowed' | 'invalidLink';
type Removal = { kind: 'file' | 'link'; id: string; name: string };

@Component({
  selector: 'app-attachments-section',
  imports: [FormsModule, NgTemplateOutlet, TranslocoDirective, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './attachments-section.html',
})
export class AttachmentsSection {
  protected readonly store = inject(ApplicationDrawerStore);

  readonly files = input.required<ApplicationFile[]>();
  readonly links = input.required<ApplicationLink[]>();

  protected readonly accepted = ACCEPTED_FILES;
  protected readonly formatFileSize = formatFileSize;
  protected readonly isPdf = (file: ApplicationFile): boolean =>
    file.contentType === 'application/pdf';
  protected readonly added = (file: ApplicationFile): string =>
    formatDateTime(file.createdAt).slice(0, 10);

  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly busy = signal(false);
  protected readonly removal = signal<Removal | null>(null);

  protected readonly addingLink = signal(false);
  protected readonly linkLabel = signal('');
  protected readonly linkUrl = signal('');
  protected readonly editingLinkId = signal<string | null>(null);

  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');

  protected pickFile(): void {
    this.picker()?.nativeElement.click();
  }

  protected onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      this.error.set('fileTooLarge');
      return;
    }
    this.run(
      this.store.uploadFile(file),
      () => undefined,
      (status) =>
        status === 413 ? 'fileTooLarge' : status === 400 ? 'fileTypeNotAllowed' : 'error',
    );
  }

  protected startAddLink(): void {
    this.editingLinkId.set(null);
    this.linkLabel.set('');
    this.linkUrl.set('');
    this.error.set(null);
    this.addingLink.set(true);
  }

  protected startEditLink(link: ApplicationLink): void {
    this.addingLink.set(false);
    this.editingLinkId.set(link.id);
    this.linkLabel.set(link.label);
    this.linkUrl.set(link.url);
    this.error.set(null);
  }

  protected cancelLink(): void {
    this.addingLink.set(false);
    this.editingLinkId.set(null);
    this.error.set(null);
  }

  protected saveLink(): void {
    const input = { label: this.linkLabel().trim(), url: this.linkUrl().trim() };
    if (!input.label || !HTTP_URL.test(input.url)) {
      this.error.set('invalidLink');
      return;
    }
    const editing = this.editingLinkId();
    const request = editing ? this.store.updateLink(editing, input) : this.store.addLink(input);
    this.run(
      request,
      () => this.cancelLink(),
      () => 'error',
    );
  }

  protected askRemove(removal: Removal): void {
    this.error.set(null);
    this.removal.set(removal);
  }

  protected confirmRemove(): void {
    const removal = this.removal();
    if (!removal) return;
    const request =
      removal.kind === 'file'
        ? this.store.removeFile(removal.id)
        : this.store.removeLink(removal.id);
    this.run(
      request,
      () => this.removal.set(null),
      () => 'error',
      () => this.removal.set(null),
    );
  }

  private run(
    request: Observable<void>,
    onSuccess: () => void,
    errorKey: (status: number) => ErrorKey,
    onError: () => void = () => undefined,
  ): void {
    this.error.set(null);
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        onSuccess();
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.error.set(errorKey(failure instanceof HttpErrorResponse ? failure.status : 0));
        onError();
      },
    });
  }
}
