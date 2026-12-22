import { TestBed } from '@angular/core/testing';
import { BpmPostingImpact, postingCycle } from './posting-impact';

describe('BpmPostingImpact · fiche de confirmation 3 axes (Tome 10 §17.1)', () => {
  function mount(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({ imports: [BpmPostingImpact] });
    const fixture = TestBed.createComponent(BpmPostingImpact);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture;
  }

  it('cas témoin « Colle · 60 € · Cuisine » financé par le cycle : trace novembre, charge décembre, part de tâche et patrimoine à la clôture', () => {
    const fixture = mount({
      source: 'cycle',
      direction: 'charge',
      amountCents: 6000,
      announced: '2026-11-29',
      paid: '2026-11-30',
      accounting: '2026-12-02',
      anchorDay: 1,
      validated: true,
      project: 'Cuisine',
      task: 'Poser le carrelage',
      taskShareCents: 30000,
      taskRemainingCents: 30000,
      envelopeRemainingCents: 120000,
    });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Cuisine');
    expect(text).toContain('Poser le carrelage');
    expect(text).toContain('Trace du paiement sur novembre 2026 (sans imputation) · imputation sur décembre 2026');
    expect(text).toContain('Part de la tâche : 300,00');
    expect(text).toContain('Non réglé de l’enveloppe : 1');
    expect(text).toContain('Aucun prélèvement direct · le résultat entrera au patrimoine à la clôture du cycle.');
  });

  it('cas témoin « Colle · 60 € · Cuisine » financé par le patrimoine : hors cycle et imputation directe au patrimoine', () => {
    const fixture = mount({
      source: 'patrimoine',
      direction: 'charge',
      amountCents: 6000,
      announced: '2026-11-29',
      paid: '2026-11-30',
      accounting: '2026-12-02',
      anchorDay: 1,
      validated: true,
      project: 'Cuisine',
      task: 'Poser le carrelage',
    });
    const root = fixture.nativeElement as HTMLElement;
    const text = root.textContent ?? '';
    expect(root.querySelector('.posting-impact')?.getAttribute('data-source')).toBe('patrimoine');
    expect(text).toContain('Hors cycle · aucun montant imputé sur le cycle');
    expect(text).toContain('Imputation directe sur le stock de patrimoine.');
  });

  it('cycle décalé (ancrage au 15) : rattache chaque date à son cycle réel et affiche le rappel d’ancrage', () => {
    expect(postingCycle('2026-11-10', 15)).toBe('octobre 2026');
    expect(postingCycle('2026-11-20', 15)).toBe('novembre 2026');
    const fixture = mount({
      source: 'cycle',
      direction: 'charge',
      amountCents: 4500,
      announced: '2026-11-10',
      paid: '2026-11-20',
      accounting: '2026-11-20',
      anchorDay: 15,
      validated: true,
    });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Cycle ancré le 15 : chaque date est rattachée à son cycle réel.');
    expect(text).toContain('Cycle novembre 2026');
  });
});
