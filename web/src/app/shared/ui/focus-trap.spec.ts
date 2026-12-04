import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusTrap } from './focus-trap';

@Component({
  imports: [FocusTrap],
  template: `
    <button id="trigger" type="button">open</button>
    @if (open()) {
      <div appFocusTrap id="dialog">
        <button id="first" type="button">a</button>
        <button id="skipped" type="button" disabled>b</button>
        <input id="middle" />
        <button id="last" type="button">c</button>
      </div>
    }
  `,
})
class Host {
  open = signal(false);
}

@Component({
  imports: [FocusTrap],
  template: `<div appFocusTrap id="empty"><span>nothing</span></div>`,
})
class EmptyHost {}

const press = (el: Element, shiftKey = false): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  el.dispatchEvent(event);
  return event;
};

describe('FocusTrap', () => {
  let fixture: ComponentFixture<Host>;
  let root: HTMLElement;
  const el = (id: string) => root.querySelector<HTMLElement>(`#${id}`) as HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    fixture.detectChanges();
    el('trigger').focus();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => root.remove());

  it('wraps Tab from the last element to the first', () => {
    el('last').focus();
    expect(press(el('last')).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('first'));
  });

  it('wraps Shift+Tab from the first element to the last', () => {
    el('first').focus();
    expect(press(el('first'), true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('last'));
  });

  it('leaves Tab between inner elements to the browser', () => {
    el('first').focus();
    expect(press(el('first')).defaultPrevented).toBe(false);
  });

  it('skips disabled buttons when wrapping', () => {
    el('middle').focus();
    el('last').focus();
    press(el('last'));
    press(el('first'), true);
    expect(document.activeElement).toBe(el('last'));
    expect(document.activeElement).not.toBe(el('skipped'));
  });

  it('pulls focus back in when it sits outside the dialog', () => {
    el('trigger').focus();
    press(el('dialog'));
    expect(document.activeElement).toBe(el('first'));
  });

  it('restores focus to the opener when the dialog is removed', async () => {
    el('first').focus();
    fixture.componentInstance.open.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(el('trigger'));
  });

  it('focuses the host when nothing inside is focusable', () => {
    const empty = TestBed.createComponent(EmptyHost);
    document.body.appendChild(empty.nativeElement);
    const host = empty.nativeElement.querySelector('#empty') as HTMLElement;
    expect(press(host).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(host);
    empty.nativeElement.remove();
  });
});
