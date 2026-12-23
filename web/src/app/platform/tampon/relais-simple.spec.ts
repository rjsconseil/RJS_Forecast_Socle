import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api.service';
import { creerDerniereLecture, creerEcriture, creerEcritureParLigne } from './index';

/** Une réponse que le test livre quand il veut. */
function differee<T>() {
  let repondre!: (valeur: T) => void;
  let refuser!: (erreur: unknown) => void;
  const promesse = new Promise<T>((resolve, reject) => { repondre = resolve; refuser = reject; });
  return { promesse, repondre, refuser };
}

describe('Zone Tampon · écriture simple', () => {
  it('ignore une seconde demande pendant la première, puis rend son résultat', async () => {
    const ecriture = creerEcriture('', (e) => e.messageUtilisateur);
    const reponse = differee<string>();
    const premiere = ecriture.lancer(() => reponse.promesse);
    expect(ecriture.enCours()).toBe(true);
    const seconde = vi.fn(async () => 'double');
    expect(await ecriture.lancer(seconde)).toBeNull();
    expect(seconde).not.toHaveBeenCalled();
    reponse.repondre('enregistré');
    expect(await premiere).toBe('enregistré');
    expect(ecriture.enCours()).toBe(false);
  });

  it('traduit le refus pour l’écran, puis l’efface au nouvel essai', async () => {
    const ecriture = creerEcriture<string | null>(null, (e) => (e.conflitVersion ? 'conflit' : e.messageUtilisateur));
    const conflit = new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Version dépassée' });
    expect(await ecriture.lancer(async () => { throw conflit; })).toBeNull();
    expect(ecriture.erreur()).toBe('conflit');
    expect(ecriture.enCours()).toBe(false);
    await ecriture.lancer(async () => 'ok');
    expect(ecriture.erreur()).toBeNull();
    ecriture.signaler('Montant attendu');
    expect(ecriture.erreur()).toBe('Montant attendu');
  });
});

describe('Zone Tampon · écriture par ligne', () => {
  it('nomme la ligne en cours, ignore les autres et pose le refus sur la bonne', async () => {
    const refuser = vi.fn();
    const ecriture = creerEcritureParLigne((ligne, e) => refuser(ligne, e.messageUtilisateur));
    const reponse = differee<string>();
    const loyer = ecriture.lancer('loyer', () => reponse.promesse);
    expect(ecriture.ligne()).toBe('loyer');
    const autre = vi.fn(async () => 'autre');
    expect(await ecriture.lancer('salaire', autre)).toBeNull();
    expect(autre).not.toHaveBeenCalled();
    reponse.refuser(new ApiError(400, { code: 'VALIDATION', action: null, message: 'Montant attendu' }));
    expect(await loyer).toBeNull();
    expect(refuser).toHaveBeenCalledExactlyOnceWith('loyer', 'Montant attendu');
    expect(ecriture.ligne()).toBeNull();
    expect(await ecriture.lancer('salaire', autre)).toBe('autre');
  });
});

describe('Zone Tampon · dernière lecture', () => {
  it('ne garde que la réponse de la dernière demande, quel que soit l’ordre d’arrivée', async () => {
    const lire = creerDerniereLecture();
    const recu = vi.fn(), echec = vi.fn(), fin = vi.fn();
    const lente = differee<string>(), rapide = differee<string>();
    const ancienne = lire(() => lente.promesse, { recu, echec, fin });
    const nouvelle = lire(() => rapide.promesse, { recu, echec, fin });
    rapide.repondre('décembre');
    await nouvelle;
    lente.refuser(new Error('trop tard'));
    await ancienne;
    expect(recu.mock.calls).toEqual([['décembre']]);
    expect(echec).not.toHaveBeenCalled();
    expect(fin).toHaveBeenCalledTimes(1);
  });

  it('signale l’échec de la demande en cours et lève le chargement', async () => {
    const lire = creerDerniereLecture();
    const recu = vi.fn(), echec = vi.fn(), fin = vi.fn();
    const panne = new Error('réseau');
    await lire(async () => { throw panne; }, { recu, echec, fin });
    expect(echec).toHaveBeenCalledWith(panne);
    expect(recu).not.toHaveBeenCalled();
    expect(fin).toHaveBeenCalledTimes(1);
  });
});
