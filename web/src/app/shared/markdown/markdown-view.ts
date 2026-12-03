import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { marked } from 'marked';

// marked does not sanitize. The HTML goes through [innerHTML], where Angular's built-in
// sanitizer strips scripts, event handlers and javascript: URLs, so no extra library is needed.
@Component({
  selector: 'app-markdown-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="markdown" [innerHTML]="html()"></div>`,
})
export class MarkdownView {
  readonly source = input.required<string>();

  protected readonly html = computed(() =>
    marked.parse(this.source(), { async: false, gfm: true, breaks: true }),
  );
}
