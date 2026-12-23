import { applyChampsObligatoires, avecMention, estObligatoire, MentionPipe } from './champs-obligatoires';

describe('champs obligatoires dans les formulaires', () => {
  afterEach(() => applyChampsObligatoires(null));

  it('laisse le libellé tel quel tant que rien n’est réglé', () => {
    expect(estObligatoire('operation', 'note')).toBe(false);
    expect(avecMention('Note (facultatif)', 'operation', 'note')).toBe('Note (facultatif)');
  });

  it('annonce un champ devenu obligatoire, sans garder « facultatif »', () => {
    applyChampsObligatoires({ operation: ['note'], projet: ['amount', 'dueDate'] });
    const mention = new MentionPipe();
    expect(mention.transform('Note (facultatif)', 'operation', 'note')).toBe('Note (obligatoire)');
    expect(mention.transform('Enveloppe de moyens (€), facultative', 'projet', 'amount')).toBe('Enveloppe de moyens (€), obligatoire');
    expect(mention.transform('Échéance', 'projet', 'dueDate')).toBe('Échéance (obligatoire)');
    expect(mention.transform('Échéance', 'tache', 'dueDate')).toBe('Échéance');
  });
});
