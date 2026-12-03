import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarkdownView } from './markdown-view';

describe('MarkdownView', () => {
  let fixture: ComponentFixture<MarkdownView>;
  let host: HTMLElement;

  const render = async (source: string) => {
    fixture.componentRef.setInput('source', source);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MarkdownView] });
    fixture = TestBed.createComponent(MarkdownView);
    host = fixture.nativeElement as HTMLElement;
    (window as unknown as { x?: number }).x = undefined;
  });

  it('renders headings, lists, bold text and code', async () => {
    await render('# Title\n\n- one\n- two\n\n**bold** and `code`');
    expect(host.querySelector('h1')?.textContent).toBe('Title');
    expect(host.querySelectorAll('li')).toHaveLength(2);
    expect(host.querySelector('strong')?.textContent).toBe('bold');
    expect(host.querySelector('code')?.textContent).toBe('code');
  });

  it('removes scripts and event handlers', async () => {
    await render('<script>window.x=1</script>\n\n<img src="x" onerror="window.x=1">');
    expect(host.querySelector('script')).toBeNull();
    expect(host.innerHTML).not.toMatch(/onerror/i);
    expect((window as unknown as { x?: number }).x).toBeUndefined();
  });

  it('neutralises javascript: links', async () => {
    await render('[click](javascript:window.x=1)');
    const href = host.querySelector('a')?.getAttribute('href') ?? '';
    expect(href.startsWith('javascript:')).toBe(false);
  });

  it('keeps ordinary links', async () => {
    await render('[docs](https://example.com/docs)');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('https://example.com/docs');
  });
});
