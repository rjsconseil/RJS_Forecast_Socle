import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MpvImportAcces, type ApercuImportBancaire } from '../tampon/mpv-import-acces';
import { BpmBankImportDialog } from './bank-import-dialog';

const APERCU: ApercuImportBancaire = {
  format: 'csv',
  budgetId: 'bud_1',
  lignes: [
    {
      numero: 2,
      date: '2026-12-11',
      direction: 'charge',
      label: 'CARREFOUR MARKET',
      amount: 45.9,
      amountCents: 4590,
      costCenterRef: 'std:alimentation',
      categorieSource: 'mot_cle',
      fitId: null,
      fingerprint: 'fp-1',
      estDoublon: false,
      doublonType: 'flou',
      doublonOperationId: null,
      doublonProbable: true,
      doublonProbableOperationId: 'op-old',
      doublonEcartJours: 1,
      selectionnee: true,
    },
    {
      numero: 3,
      date: '2026-12-12',
      direction: 'charge',
      label: 'DEJA IMPORTE',
      amount: 12,
      amountCents: 1200,
      costCenterRef: 'std:divers',
      categorieSource: 'defaut',
      fitId: null,
      fingerprint: 'fp-2',
      estDoublon: true,
      doublonType: 'exact',
      doublonOperationId: 'op-dup',
      doublonProbable: false,
      selectionnee: false,
    },
  ],
  totaux: {
    total: 2,
    nouvelles: 1,
    doublons: 1,
    doublonsProbables: 1,
    autoCategorisees: 1,
    invalides: 0,
    totalChargesCents: 5790,
    totalRevenusCents: 0,
  },
  erreurs: [],
  postes: [
    { ref: 'std:alimentation', label: 'Alimentation', direction: 'charge' },
    { ref: 'std:divers', label: 'Divers', direction: 'charge' },
  ],
};

describe('BpmBankImportDialog', () => {
  it('analyse un relevé, affiche les badges auto et doublon probable, puis importe les lignes retenues', async () => {
    const acces = {
      apercevoir: vi.fn(async () => APERCU),
      executer: vi.fn(async () => ({
        replayed: false,
        budgetId: 'bud_1',
        createdCount: 1,
        skippedDuplicatesCount: 1,
        operationIds: ['op_new_1'],
      })),
    };
    TestBed.configureTestingModule({
      imports: [BpmBankImportDialog],
      providers: [{ provide: MpvImportAcces, useValue: acces }],
    });
    const fixture = TestBed.createComponent(BpmBankImportDialog);
    const comp = fixture.componentInstance;
    const emis: string[] = [];
    comp.imported.subscribe((m) => emis.push(m));

    comp.open();
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[role="dialog"]')).not.toBeNull();

    const relais = (comp as unknown as { relais: { definirContenu: (s: string) => void; analyser: () => Promise<void>; changerPoste: (fp: string, ref: string) => void; basculerLigne: (fp: string, c: boolean) => void; fermer: () => void } }).relais;
    relais.definirContenu('Date;Libellé;Montant\n2026-12-11;CARREFOUR;-45,90');
    await relais.analyser();
    fixture.detectChanges();

    expect(acces.apercevoir).toHaveBeenCalled();
    expect(html.textContent).toContain('CARREFOUR MARKET');
    expect(html.textContent).toContain('Doublon probable');
    expect(html.textContent).toContain('Poste suggéré');

    relais.changerPoste('fp-1', 'std:divers');
    relais.basculerLigne('fp-2', false);
    fixture.detectChanges();

    const btnImport = html.querySelector<HTMLButtonElement>('.btn-primary');
    btnImport?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(acces.executer).toHaveBeenCalled();
    expect(emis.length).toBe(1);
    expect(html.querySelector('[role="dialog"]')).toBeNull();
  });
});
