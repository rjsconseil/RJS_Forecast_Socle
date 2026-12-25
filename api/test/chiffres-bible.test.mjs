// Le contrôle des chiffres de la Bible (scripts/chiffres-bible.mjs) voit un chiffre faux, une liste incomplète, un
// fichier disparu, et ne peut pas se vider sans le dire. La comparaison avec le code se fait en CI (`bible:chiffres`).
import assert from 'node:assert/strict';
import test from 'node:test';
import { REGLES, comparerLesChiffres, comparerLesInventaires, documentsDeLaBible, verifierLesDemandesCitees, verifierLesFichiersCites } from '../../scripts/chiffres-bible.mjs';
import { champsEcrits, verifierLesNomsCites, verifierLesSorties } from '../../scripts/exactitude-bible.mjs';

const doc = (texte, fichier = 'docs/socle/Tome0-ESSAI.md') => [{ fichier, texte }];
const regle = (fait, premiers) => REGLES.filter((r) => r.fait === fait).slice(0, premiers);

test('un chiffre faux est signalé avec sa ligne, puis corrigé sans changer la phrase', () => {
  const { ecarts, corriges } = comparerLesChiffres(doc('Titre\n\nLes **37 codes d’erreur** du serveur.'), { erreurs: [39, 'Codes d’erreur'] }, regle('erreurs'));
  assert.equal(ecarts.length, 1);
  assert.match(ecarts[0], /Tome0-ESSAI\.md:3 .*le code en compte 39/);
  assert.equal(corriges[0].texte, 'Titre\n\nLes **39 codes d’erreur** du serveur.');
});

test('l’espace des milliers est gardée', () => {
  const { corriges } = comparerLesChiffres(doc('les **1 752 colonnes SQL**'), { colonnes: [1760, 'Colonnes'] }, regle('colonnes'));
  assert.equal(corriges[0].texte, 'les **1 760 colonnes SQL**');
});

test('un chiffre juste ne dit rien ; une règle que plus aucun texte n’emploie est une erreur', () => {
  const faits = { modules: [12, 'Modules'] };
  assert.deepEqual(comparerLesChiffres(doc('12 modules assemblés dans l’ordre'), faits, regle('modules')).ecarts, []);
  assert.match(comparerLesChiffres(doc('Plus rien ici'), faits, regle('modules')).ecarts[0], /Règle sans emploi/);
});

test('une liste incomplète ou périmée est signalée', () => {
  const texte = '### Catalogue complet des 2 codes\n\n| `NOT_FOUND` | 404 |\n| `ANCIEN_CODE` | 400 |\n\n### Suite\n';
  const ecarts = comparerLesInventaires(doc(texte), { coeur: [], inventaires: { erreurs: ['NOT_FOUND', 'VALIDATION'], metriques: [], variables: [] } });
  assert.deepEqual(ecarts, ['Tome 0, codes d’erreur : VALIDATION manque', 'Tome 0, codes d’erreur : ANCIEN_CODE n\'existe plus dans le code']);
});

test('un fichier cité doit exister, sauf si la phrase le dit supprimé', () => {
  const texte = 'Voir `api/src/absent.mjs`.\nLe fichier `shared/ancien.json` a été supprimé.\nVoir `package.json` et `api/src/server.mjs`.';
  assert.deepEqual(verifierLesFichiersCites(doc(texte)), ["docs/socle/Tome0-ESSAI.md:1 cite api/src/absent.mjs, qui n'existe pas"]);
});

test('une demande citée doit être au catalogue', () => {
  const texte = '`CHUB.SESSION.*` et `CHUB.SESSION.CONNECTER`.\n`CHUB.AUTH.*` et `CHUB.SESSION.OUVRIR`.\nProposition : `CHUB.ACTIFS.CREER`.';
  assert.deepEqual(verifierLesDemandesCitees(doc(texte), ['CHUB.SESSION.CONNECTER']), [
    'docs/socle/Tome0-ESSAI.md:2 cite CHUB.AUTH.*, absente du catalogue', 'docs/socle/Tome0-ESSAI.md:2 cite CHUB.SESSION.OUVRIR, absente du catalogue']);
});

test('les douze tomes et les deux manuels sont contrôlés', () => {
  const fichiers = documentsDeLaBible().map((d) => d.fichier);
  assert.equal(fichiers.filter((f) => /\/Tome\d+-/.test(f)).length, 12);
  assert.ok(fichiers.includes('docs/socle/MOTEUR-M-EXT.md') && fichiers.includes('docs/socle/MANUEL-TECHNIQUE-MOTEUR.md'));
});

test('la forme d’une réponse se lit avec ses sous-champs, ses champs facultatifs et ses remarques', () => {
  assert.deepEqual(champsEcrits(" total: number, rows: Array<{ id, 'nom-long'? }>, lock (porte { x }), etat: 'a' | 'b', ... ").map((c) => c.nom + (c.facultatif ? '?' : '')),
    ['total', 'rows', 'rows.id', 'rows.nom-long?', 'lock', 'etat']);
});

test('une fiche qui annonce un champ que la demande ne rend pas est signalée', () => {
  const contrat = { 'CHUB.ESSAI.LIRE': { sortie: { rows: 'liste', 'rows[]': 'objet', 'rows[].id': 'texte', vides: 'liste', total: 'nombre' } } };
  const fiche = (forme) => doc(`### 1.1 \`CHUB.ESSAI.LIRE\`\n- **Sortie (\`donnees\`)** : \`${forme}\`.`);
  const connu = (mot) => mot === 'reason';
  assert.deepEqual(verifierLesSorties(fiche('{ rows: Array<{ id }>, total }'), contrat, connu), { fiches: 1, ecarts: [] });
  assert.deepEqual(verifierLesSorties(fiche('{ items[], rows: Array<{ ref }> }'), contrat, connu).ecarts, [
    'docs/socle/Tome0-ESSAI.md:2 CHUB.ESSAI.LIRE ne rend pas « items »', 'docs/socle/Tome0-ESSAI.md:2 CHUB.ESSAI.LIRE ne rend pas « rows.ref »']);
  // Le relevé ne voit pas l'intérieur d'une liste vide ni un champ facultatif : leur nom doit au moins exister dans le code.
  assert.deepEqual(verifierLesSorties(fiche('{ vides: Array<{ reason, motif }>, reason? }'), contrat, connu).ecarts, ['docs/socle/Tome0-ESSAI.md:2 CHUB.ESSAI.LIRE ne rend pas « vides.motif »']);
});

test('un nom de la base ou du code cité doit exister ; un modèle ou une phrase « supprimé » passe', () => {
  const texte = '`PROC_MB_echeances` et `M_versions`.\n`liveValue`, `PROC_MB_*`, `<SEC>_res_*`.\n`M_resultats` a été supprimé.';
  assert.deepEqual(verifierLesNomsCites(doc(texte), (mot) => mot === 'M_versions'), [
    'docs/socle/Tome0-ESSAI.md:1 cite PROC_MB_echeances, absent du code', 'docs/socle/Tome0-ESSAI.md:2 cite liveValue, absent du code']);
});
