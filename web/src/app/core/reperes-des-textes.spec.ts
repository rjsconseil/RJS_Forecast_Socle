import { motifDuTexte, reperer } from './reperes-des-textes';

describe('Repères des textes réglables', () => {
  it('tire la phrase exacte d’un texte sans valeur, un motif d’un texte à valeurs, rien d’un texte trop court', () => {
    const ecrire = (cle: string, v: Record<string, string>) => ({ a: 'Votre brouillon a été repris.', b: `Encore ${v['reste'] ?? '{reste}'} à constituer.`, c: `${v['n'] ?? ''} €` } as Record<string, string>)[cle];
    expect(motifDuTexte('a', ecrire)).toBe('Votre brouillon a été repris.');
    const b = motifDuTexte('b', ecrire, 'Encore {reste} à constituer.') as RegExp;
    expect(b.test('Encore 1 200 € à constituer.')).toBe(true);
    expect(b.test('Rien à constituer.')).toBe(false);
    expect(motifDuTexte('c', ecrire, '{n} €')).toBeNull();
  });

  it('repère l’élément le plus profond qui affiche la phrase, ses attributs lus compris', () => {
    const racine = document.createElement('div');
    racine.innerHTML = `
      <section><h2><span>Plafonds du cycle</span></h2>
      <p>Encore <b>300 €</b> à constituer.</p>
      <input placeholder="Chercher un poste" />
      <p>Autre chose</p></section>`;
    const motifs: Record<string, string | RegExp> = { titre: 'Plafonds du cycle', reste: /^Encore [\s\S]+? à constituer\.$/, champ: 'Chercher un poste', absent: 'Introuvable' };
    const trouves = reperer(racine, Object.keys(motifs), (c) => motifs[c]);
    expect(trouves.map((t) => [t.cle, t.el.tagName])).toEqual([['titre', 'SPAN'], ['reste', 'P'], ['champ', 'INPUT']]);
  });
});
