import { TestBed } from '@angular/core/testing';
import { PwaService } from './pwa';

describe('PwaService', () => {
  afterEach(() => {
    document.querySelector('meta[name="theme-color"]')?.remove();
    vi.restoreAllMocks();
  });

  it('suit les événements online / offline du navigateur', () => {
    const spyOnLine = vi.spyOn(navigator, 'onLine', 'get');
    spyOnLine.mockReturnValue(true);
    const service = TestBed.inject(PwaService);
    expect(service.horsLigne()).toBe(false);

    spyOnLine.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    expect(service.horsLigne()).toBe(true);

    spyOnLine.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(service.horsLigne()).toBe(false);
  });

  it('synchronise la balise meta theme-color sur le jeton --app-canvas sans couleur écrite en dur', () => {
    document.documentElement.style.setProperty('--app-canvas', 'rgb(15, 18, 32)');
    const service = TestBed.inject(PwaService);
    service.enregistrerServiceWorker();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    expect(meta?.content).toBe('rgb(15, 18, 32)');
    document.documentElement.style.removeProperty('--app-canvas');
  });
});
