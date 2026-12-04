import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ExportDataDialog } from './export-data-dialog';

@Component({
  selector: 'app-header',
  imports: [TranslocoDirective, RouterLink, RouterLinkActive, ExportDataDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-header.html',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class AppHeader {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly menuContainer = viewChild<ElementRef<HTMLElement>>('menuContainer');
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');

  protected readonly username = computed(() => this.auth.user()?.username ?? '');
  protected readonly menuOpen = signal(false);
  protected readonly exportDialogOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected openExportDialog(): void {
    this.closeMenu();
    this.exportDialogOpen.set(true);
  }

  protected closeExportDialog(): void {
    this.exportDialogOpen.set(false);
    this.menuTrigger()?.nativeElement.focus();
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.menuOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.menuContainer()?.nativeElement.contains(target)) {
      this.closeMenu();
    }
  }

  protected onEscape(): void {
    if (!this.menuOpen()) return;
    this.closeMenu();
    this.menuTrigger()?.nativeElement.focus();
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/login'));
  }
}
