import { choisirInterface, nomDeLInterface, OUTILS } from './textes';

describe('Nom d’un chiffre selon l’interface', () => {
  afterEach(() => choisirInterface(null));

  it('Programme nomme un chiffre à sa façon, une autre interface garde le nom du registre', () => {
    choisirInterface('programme');
    expect(nomDeLInterface('bpm.patrimoineDisponible')).toContain('apital');
    expect(OUTILS.nom?.('bpm.patrimoineDisponible')).toBe(nomDeLInterface('bpm.patrimoineDisponible'));
    choisirInterface('mon-projet-de-vie');
    expect(nomDeLInterface('bpm.patrimoineDisponible')).toBeUndefined();
  });
});
