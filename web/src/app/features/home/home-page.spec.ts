import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { HomePage } from './home-page';

describe('HomePage', () => {
  const auth = { logout: vi.fn() };
  let fixture: ComponentFixture<HomePage>;
  let host: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    auth.logout.mockReset();
    auth.logout.mockReturnValue(of(undefined));
    await TestBed.configureTestingModule({
      imports: [
        HomePage,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(HomePage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('shows the greeting and a logout button', () => {
    expect(host.querySelector('h1')?.textContent).toContain('Dzień dobry! :)');
    expect(host.querySelector('button')?.textContent).toContain('Wyloguj');
  });

  it('Wyloguj calls logout and navigates to /login', async () => {
    (host.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
