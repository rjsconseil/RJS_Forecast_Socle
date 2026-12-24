import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';
import { groupesDeLaComparaison, jourDansLeCycle, phraseDeLEtape, phraseDuCycle, pointsForts, prioriteDeLaCloture, prioriteDesBilans, type LigneComparee } from './tampon';

const cloture = () => reponsesFamille()['CHUB.FAMILLE.CLOTURE.LIRE'];
const bilans = () => reponsesFamille()['CHUB.FAMILLE.BILANS.LIRE'];
const ligne = (cle: string, sens: string, ecartCents: number | null): LigneComparee => ({ bloc: 'poste', cle, libelle: cle, avantCents: 100, apresCents: ecartCents === null ? null : 100 + ecartCents, tendance: 'stable', ecartCents, sens });

describe('Budget Famille · clôture et bilans', () => {
  it('dit pourquoi un cycle ne peut pas encore se clore, puis qu’il est prêt', () => {
    const d = cloture();
    d.cycle = { ...d.cycle, phase: 'passe', clos: false };
    d.aFermer = [d.cycle];
    expect(phraseDuCycle({ ...d, pret: false, suivi: { ...d.suivi, restants: 1 } })).toBe('Encore 1 point à régler, et novembre pourra être clos.');
    expect(phraseDuCycle({ ...d, pret: true })).toBe('Tout est réglé\u00a0: novembre peut être clos.');
    expect(prioriteDeLaCloture({ ...d, pret: true }).geste).toBe('clore');
    expect(phraseDuCycle({ ...d, pret: false, aFermer: [{ cle: '2026-10', debut: '2026-10-01', fin: '2026-10-31' }], suivi: { ...d.suivi, restants: 0 } })).toContain('commence par octobre');
  });

  it('ne prétend pas qu’un cycle clos avait tout réglé entre les personnes', () => {
    const d = cloture();
    d.cycle = { ...d.cycle, clos: true };
    d.equilibre = [{ id: 'x', deId: 'a', de: 'Bruno', versId: null, vers: null, montantCents: 4200 }];
    const etape = { cle: 'partager', etat: 'a_jour', nombre: 0 };
    expect(phraseDeLEtape(d, etape)).toBe('À la clôture, 1 virement restait à faire.');
    d.cycle = { ...d.cycle, clos: false };
    expect(phraseDeLEtape(d, { ...etape, nombre: 1 })).toMatch(/^Bruno rend 42,00\s€ au pot commun\.$/);
  });

  it('propose le dernier jour d’un cycle fini, et aujourd’hui sinon', () => {
    expect(jourDansLeCycle({ fin: '2020-01-31' })).toBe('2020-01-31');
    expect(jourDansLeCycle({ fin: '2999-01-31' }) < '2999-01-31').toBe(true);
  });

  it('range les écarts par sens, sans dire « pareil » d’un chiffre absent d’une photo', () => {
    const groupes = groupesDeLaComparaison([ligne('a', 'mieux', -20), ligne('b', 'moins_bien', 30), ligne('c', 'egal', null), ligne('d', 'egal', 0)]);
    expect(groupes.map((g) => [g.cle, g.lignes.map((l) => l.cle)])).toEqual([['mieux', ['a']], ['moins_bien', ['b']], ['neutre', ['c']], ['egal', ['d']]]);
  });

  it('retient d’un cycle ce qui réjouit, et rien sans suivi', () => {
    const [c] = bilans().cycles;
    expect(pointsForts({ ...c, suivi: null })).toEqual([]);
    expect(pointsForts({ ...c, suivi: { ...c.suivi!, meilleur: true, taches: 2, votes: 1 } }).map((f) => f.cle)).toEqual(expect.arrayContaining(['meilleur', 'taches', 'votes']));
  });

  it('met en avant le cycle à clore, sinon le dernier bilan', () => {
    const d = bilans();
    expect(prioriteDesBilans({ ...d, aClore: null }).titre).toMatch(/gagnés$/);
    expect(prioriteDesBilans({ ...d, aClore: { cle: '2026-10', debut: '2026-10-01', fin: '2026-10-31', soldeRealiseCents: 100, restants: 2 } }).ton).toBe('attente');
    expect(prioriteDesBilans({ ...d, aClore: null, cycles: [] }).ton).toBe('info');
  });

  it('toucher deux photos les compare, la plus ancienne d’abord', async () => {
    const ecran = await ouvrirFamille('/famille/bilans');
    const album = ecran.page().querySelector('.fam-album')!;
    await ecran.cliquer('Aujourd’hui', album);
    expect(ecran.texte()).toContain('est choisie');
    await ecran.cliquer('Début novembre', album);
    const photos = ecran.porte.donnees['CHUB.FAMILLE.PHOTOS.LISTER'].photos;
    const id = (titre: string) => photos.find((p) => p.titre === titre)!.id;
    expect(ecran.porte.lire).toHaveBeenCalledWith('CHUB.FAMILLE.PHOTOS.COMPARER', { a: id('Début novembre'), b: id('Aujourd’hui') });
  });

  it('choisir un cycle le lit, et « Tous les cycles » y revient', async () => {
    const ecran = await ouvrirFamille('/famille/bilans');
    await ecran.cliquer('Octobre', ecran.page().querySelector('famille-bilan-liste')!);
    expect(ecran.porte.lire).toHaveBeenCalledWith('CHUB.FAMILLE.BILANS.LIRE', { cycle: '2026-10' });
    await ecran.cliquer('Tous les cycles');
    expect(ecran.page().querySelector('.fam-bilans.is-detail')).toBeNull();
  });

  it('un cycle clos ne propose plus aucun geste qui l’écrirait', async () => {
    const donnees = reponsesFamille(), d = donnees['CHUB.FAMILLE.CLOTURE.LIRE'];
    Object.assign(d, { cycle: { ...d.cycle, clos: true }, pret: false });
    const ecran = await ouvrirFamille('/famille/cloture', porteFamille(donnees));
    const gestes = ecran.boutons(ecran.page().querySelector('famille-cloture-page')!).filter((b) => b.classList.contains('btn')).map((b) => b.textContent?.trim());
    expect(gestes).toEqual([]);
    expect(ecran.texte()).toContain('Relire son bilan');
  });
});
