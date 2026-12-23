import { signesDeLaFormule } from './figure-signes';

describe('signes des termes d’un calcul', () => {
  it('lit une suite d’additions et de soustractions', () => {
    expect([...signesDeLaFormule('bpm.resultat + bpm.aRecevoir - bpm.aPayer')!.values()]).toEqual(['+', '+', '−']);
  });
  it('ne dit rien d’une formule qui multiplie, choisit ou groupe', () => {
    for (const formule of ['a * b', 'max(a, b)', 'a - (b + c)', '', null]) expect(signesDeLaFormule(formule)).toBeNull();
  });
});
