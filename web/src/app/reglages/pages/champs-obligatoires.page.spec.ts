import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api.service';
import { applyChampsObligatoires, estObligatoire, type ChampsObligatoires, type ChoixDesChamps } from '../../core/champs-obligatoires';
import { chiffresDesObligatoires, choixAvec, formulairesFiltres, ReglagesChampsObligatoiresPage } from './champs-obligatoires.page';

const reponse = (value: ChoixDesChamps = {}, revision = 0): ChampsObligatoires => ({
  parametre: { key: 'chub.champsObligatoires', revision, origin: revision ? 'administration' : 'défaut du code', updatedAt: null, value },
  formulaires: [
    { cle: 'operation', nom: 'Opération', section: 'Mon budget', ajoutRapide: 'une ligne ajoutée dans le budget type', demandes: ['CHUB.X'], champs: [
      { champ: 'label', nom: 'Libellé', statut: 'systeme', precision: null, obligatoire: true },
      { champ: 'date', nom: 'Date', statut: 'defaut', precision: 'aujourd’hui', obligatoire: false },
      { champ: 'note', nom: 'Note', statut: 'choix', precision: null, obligatoire: value['operation']?.includes('note') ?? false },
    ] },
    { cle: 'projet', nom: 'Projet de la vie', section: 'Projets', ajoutRapide: null, demandes: ['CHUB.Y'], champs: [
      { champ: 'dueDate', nom: 'Échéance', statut: 'choix', precision: null, obligatoire: value['projet']?.includes('dueDate') ?? false },
    ] },
  ],
});
const flush = () => new Promise((r) => setTimeout(r));

async function ouvrir(ecrire?: () => Promise<unknown>) {
  let etat = reponse();
  const api = {
    champsObligatoires: vi.fn(async () => etat),
    setParameter: vi.fn(async (_key: string, body: { value: unknown; expectedRevision: number }) => {
      if (ecrire) return ecrire();
      etat = reponse(body.value as ChoixDesChamps, body.expectedRevision + 1);
      return { written: true };
    }),
  };
  TestBed.configureTestingModule({ imports: [ReglagesChampsObligatoiresPage], providers: [{ provide: Api, useValue: api }] });
  const fixture = TestBed.createComponent(ReglagesChampsObligatoiresPage);
  const voir = async () => { fixture.detectChanges(); await flush(); await flush(); fixture.detectChanges(); };
  await voir();
  return { api, voir, root: fixture.nativeElement as HTMLElement };
}

describe('Réglages › Champs obligatoires', () => {
  afterEach(() => applyChampsObligatoires(null));

  it('compte et filtre les champs, et écrit les choix sans entrée vide', () => {
    const d = reponse({ operation: ['note'] }, 1);
    expect(chiffresDesObligatoires(d)).toEqual({ formulaires: 2, champs: 4, systeme: 1, reglables: 2, choisis: 1 });
    expect(chiffresDesObligatoires(null).champs).toBe(0);
    expect(formulairesFiltres(d.formulaires, 'echeance').map((f) => f.champs.length)).toEqual([1]);
    expect(formulairesFiltres(d.formulaires, 'budget')[0].champs.length).toBe(3);
    expect(choixAvec({}, 'operation', 'note', true)).toEqual({ operation: ['note'] });
    expect(choixAvec({ operation: ['note'], projet: ['dueDate'] }, 'operation', 'note', false)).toEqual({ projet: ['dueDate'] });
  });

  it('présente chaque champ avec sa règle, et seuls les champs au choix ont une case', async () => {
    const { root } = await ouvrir();
    expect(root.querySelectorAll('[data-formulaire]').length).toBe(2);
    expect(root.querySelectorAll('input[type="checkbox"]').length).toBe(2);
    expect(root.querySelector('[data-champ="label"]')?.textContent).toContain('exigé par le système');
    expect(root.querySelector('[data-champ="date"]')?.textContent).toContain('aujourd’hui');
    expect(root.querySelector('[data-formulaire="operation"]')?.textContent).toContain('une ligne ajoutée dans le budget type');
  });

  it('une case s’enregistre aussitôt et le site connaît la règle', async () => {
    const { api, root, voir } = await ouvrir();
    root.querySelector<HTMLInputElement>('[data-champ="note"] input')!.click();
    await voir();
    expect(api.setParameter).toHaveBeenCalledWith('chub.champsObligatoires', { value: { operation: ['note'] }, expectedRevision: 0 });
    expect(root.querySelector('[role="status"]')?.textContent).toContain('« Note » est obligatoire');
    expect(root.querySelector('.astra-kpi-main strong')?.textContent).toBe('1');
    expect(estObligatoire('operation', 'note')).toBe(true);
  });

  it('un refus se lit et la case revient à l’état du site', async () => {
    const { root, voir } = await ouvrir(() => Promise.reject(new Error('refus')));
    const caseNote = () => root.querySelector<HTMLInputElement>('[data-champ="note"] input')!;
    caseNote().click();
    await voir();
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(caseNote().checked).toBe(false);
  });
});
