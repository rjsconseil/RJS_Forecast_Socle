// Contrôle des calculs à l'écran (scripts/controle-calculs.mjs) : chaque chiffre affiché est lu tel quel, tiré du
// registre, ou calculé par l'écran. Le nombre de calculs à l'écran ne peut que baisser (plafond).
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/produit/champs.mjs';
import { classifyOperand, hasAmountArithmetic, memberDefinition, pipedOperands, scan } from '../../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';
import { verify } from '../../scripts/controle-calculs.mjs';
import { makeSocle } from './helpers.mjs';

test('contrôle des calculs : la valeur passée à chaque format de chiffre', () => {
  assert.deepEqual(pipedOperands(' o.amountCents | cents '), [{ pipe: 'cents', operand: 'o.amountCents' }]);
  assert.deepEqual(pipedOperands(" d.current?.targetCents ?? null | cents:'carte' "), [{ pipe: 'cents', operand: 'd.current?.targetCents ?? null' }]);
  assert.deepEqual(pipedOperands(" o.x === null ? 'Non' : 'Réalisé ' + (o.realizedAmount | euros) "), [{ pipe: 'euros', operand: 'o.realizedAmount' }]);
  assert.deepEqual(pipedOperands(" a || b | pct "), [{ pipe: 'pct', operand: 'a || b' }]);
  assert.deepEqual(pipedOperands(" 'bpm.revenus' | chiffre "), [], 'le nom d’un chiffre n’est pas un chiffre affiché');
});

test('contrôle des calculs : lu tel quel, tiré du registre, ou calculé par l’écran', () => {
  const code = `
    class X {
      protected readonly total = computed(() => this.rows().reduce((s, r) => s + r.amountCents, 0));
      protected readonly picked = computed(() => this.data()?.selected ?? null);
      protected readonly data = signal(null);
      amountOf(l) { return l.realizedCents ?? l.amountCents; }
      gapOf(l) { return l.capCents - l.engagedCents; }
      protected readonly part = computed(() => calcul('financement.depassementDeLaPart', { nouvelle: this.v(), actuelle: this.c() }) ?? 0);
      protected readonly triche = computed(() => calcul('financement.enveloppeAugmentee', { enveloppe: 1, ajout: 2 }) + this.extraCents);
    }`;
  const kind = (o, pipe = 'cents') => classifyOperand(o, pipe, code).kind;
  assert.equal(kind('o.amountCents'), 'brut');
  assert.equal(classifyOperand('f.totals.paidCents', 'cents', code).field, 'paidCents');
  assert.equal(kind('data()?.totals?.paidCents ?? 0'), 'brut');
  assert.equal(kind('p.rows.at(-1)?.realCents ?? null'), 'brut', 'un indice négatif n’est pas un calcul');
  assert.equal(kind('(gain >= 0 ? gain : -gain)'), 'brut');
  assert.equal(kind('c.evaluation.value', 'pct'), 'registre');
  assert.equal(kind('c.value', 'figureValue'), 'registre');
  assert.equal(kind('(a.contributionCents ?? 0) + (a.extraCents ?? 0)'), 'calcul');
  assert.equal(kind('total()'), 'calcul');
  assert.equal(kind('picked()'), 'brut');
  assert.equal(kind('data()'), 'brut');
  assert.equal(kind('amountOf(l)'), 'brut');
  assert.equal(kind('gapOf(l)'), 'calcul');
  assert.equal(kind('part()'), 'registre', 'un calcul du registre évalué par le site');
  assert.equal(kind('triche()'), 'calcul', 'une opération ajoutée au calcul du registre reste un calcul de l’écran');
  assert.equal(kind('formatOf(l)'), 'brut', 'une fonction partagée du site n’est pas suivie');
  assert.equal(memberDefinition(code, 'total').kind, 'computed');
  assert.equal(memberDefinition(code, 'gapOf').kind, 'méthode');
});

test('contrôle des calculs : une opération sur un montant, pas sur un indice ni dans une chaîne', () => {
  assert.equal(hasAmountArithmetic('return a.capCents - a.engagedCents;'), true);
  assert.equal(hasAmountArithmetic('Math.round(v * 100)'), true);
  assert.equal(hasAmountArithmetic('list.reduce((s, x) => s + x, 0)'), true);
  assert.equal(hasAmountArithmetic('return this.items()[i + 1];'), false);
  assert.equal(hasAmountArithmetic("return 'total - ' + name;"), false);
  assert.equal(hasAmountArithmetic('() => this.data()?.amountCents'), false);
});

test('contrôle des calculs : le site reste sous le plafond des calculs à l’écran', () => {
  const report = scan();
  const { problems, ceiling, calculs } = verify(report);
  assert.deepEqual(problems, []);
  assert.ok(calculs <= ceiling);
  assert.ok(report.totaux.ecrans > 20 && report.totaux.affichages > 200, 'le contrôle voit les écrans du site');
  for (const e of report.ecrans) assert.equal(e.affichages, e.registre + e.bruts + e.calculs, e.composant);
});

test('contrôle des calculs : servi par l’API pour Réglages › Calculs de base', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const r = admin.controleEcrans({});
  const brut = scan();
  assert.deepEqual({ ...r, champs: r.champs.map(({ labelParameter: _p, nomDOrigine: _o, ...c }) => c) }, brut);
  // Le nom d'un champ se règle : le rapport et les noms des chiffres le suivent.
  const paye = r.champs.find((c) => c.champ === 'paidCents');
  assert.equal(paye.labelParameter.key, 'metric-label.champ.paidCents');
  await admin.setParameter('metric-label.champ.paidCents', { value: 'Déjà payé', expectedRevision: 0 });
  assert.equal(admin.controleEcrans({}).champs.find((c) => c.champ === 'paidCents').nom, 'Déjà payé');
  const noms = admin.metricLabels({});
  assert.equal(noms['champ.paidCents'], 'Déjà payé');
  assert.equal(noms['budget.prevu'], 'Prévu');
  assert.equal(noms['bpm.revenus'], 'Reçu');
  await admin.setParameter('metric-label.budget.prevu', { value: 'Budget prévu', expectedRevision: 0 });
  assert.equal(admin.metricLabels({})['budget.prevu'], 'Budget prévu');
  assert.equal(scan('/nulle-part'), null, 'sans les sources du site, pas de rapport');
  assert.ok(r.champs.length > 0 && r.champs.every((c) => c.occurrences >= 1 && c.ecrans.length >= 1));
});

test('dictionnaire des champs : chaque chiffre affiché tel quel a un nom et une source retrouvée dans le code', () => {
  const report = scan();
  assert.equal(report.totaux.champsSansNom, 0);
  assert.equal(report.totaux.champsSansSource, 0);
  const paye = report.champs.find((c) => c.champ === 'paidCents');
  assert.equal(paye.nom, 'Payé');
  assert.equal(paye.nature, 'registre');
  assert.ok(paye.calculs.includes('bpm.charges'));
  assert.ok(paye.definitions[0].fichier.startsWith('api/src/') && paye.definitions[0].ligne > 0);
  assert.equal(report.champs.find((c) => c.champ === 'capCents').nature, 'saisi');
  assert.ok(report.totaux.couverture >= 95, `sources nommées : ${report.totaux.couverture} %`);
  assert.equal(report.totaux.nommes <= report.totaux.affichages, true);
  // Un champ nouveau sans nom, ou sans source, fait échouer la vérification.
  const sansNom = { ...report, champs: [...report.champs, { champ: 'nouveauCents', nom: null, nature: 'serveur', occurrences: 1, ecrans: ['X'] }] };
  assert.match(verify(sansNom).problems.join(' '), /sans nom : nouveauCents/);
  const sansSource = { ...report, champs: [...report.champs, { champ: 'mystereCents', nom: 'Mystère', nature: 'inconnue', occurrences: 1, ecrans: ['X'] }] };
  assert.match(verify(sansSource).problems.join(' '), /source est introuvable : mystereCents/);
});

test('contrôle des calculs : aucun chiffre affiché sans format du site (« % » ou « € » écrit à la main)', () => {
  const report = scan();
  assert.equal(report.totaux.sansFormat, 0, report.ecrans.filter((e) => e.sansFormat).map((e) => e.fichier).join(', '));
  const avecUn = { ...report, totaux: { ...report.totaux, sansFormat: 1 }, ecrans: [...report.ecrans, { fichier: 'web/x.html', sansFormat: 1, detailSansFormat: ['r.taux'] }] };
  assert.match(verify(avecUn).problems.join(' '), /sans format du site.*web\/x\.html \(r\.taux\)/);
});

test('contrôle des noms : titres des chiffres par le pipe chiffre, noms d’origine du site à jour', async () => {
  const { releveTitres, verifier, plafond, cleDuTitre, nomsDOrigine, EXCEPTIONS } = await import('../../scripts/controle-noms.mjs');
  const releve = releveTitres();
  assert.deepEqual(verifier(releve), []);
  assert.ok(releve.length <= plafond());
  assert.ok(!releve.some((r) => !r.fichier.startsWith('web/src/app/sections/')), 'hors sections, chaque titre de chiffre passe par le pipe');
  assert.ok(EXCEPTIONS.every((e) => e.raison));
  assert.equal(nomsDOrigine()['champ.paidCents'], 'Payé');
  assert.equal(nomsDOrigine()['budget.prevu'], 'Prévu');
  assert.equal(cleDuTitre({ champ: 'paidCents', cles: ['champ.paidCents', 'champ.payeCents'] }), 'champ.paidCents');
  assert.equal(cleDuTitre({ champ: null, cles: ['bpm.revenus', 'champ.receivedCents'] }), 'bpm.revenus');
  assert.equal(cleDuTitre({ champ: null, cles: ['budget.prevu', 'champ.plannedCents'] }), null);
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
  // Un calcul déclaré par une application autonome (chargée dans le même processus) ne change pas les noms du site.
  const { declarerCalculDApplication } = await import('../../m_moteur/api/m_settings/m_calculations.mjs');
  declarerCalculDApplication({ key: 'aa.essainoms.ecart', label: 'Écart d’essai', description: 'Essai.', formule: 'a - b', entrees: { a: { label: 'A' }, b: { label: 'B' } } });
  assert.equal(nomsDOrigine()['aa.essainoms.ecart'], undefined);
  assert.deepEqual(verifier(releve), []);
});

test('calculs du site : le site évalue les formules en vigueur du registre, avec les mêmes formules d’origine', async () => {
  const { readFile } = await import('node:fs/promises');
  const { calculsDeclares } = await import('../src/produit/calculs/index.mjs');
  const source = await readFile(new URL('../../web/src/app/core/calculs-du-site.ts', import.meta.url), 'utf8');
  const site = [...source.matchAll(/\{ key: '([^']+)', formule: '([^']+)', decimales: (\w+) \}/g)].map(([, key, formule, d]) => ({ key, formule, decimales: d === 'null' ? null : Number(d) }));
  assert.ok(site.length >= 6);
  const declares = new Map(calculsDeclares().map((d) => [d.key, d]));
  for (const c of site) {
    const d = declares.get(c.key);
    assert.ok(d && d.sorte === 'formule', `${c.key} est un calcul à formule du grand noyau`);
    assert.deepEqual({ formule: d.formule, decimales: d.decimales }, { formule: c.formule, decimales: c.decimales }, c.key);
  }
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const lu = () => admin.calculsDuSite({}).calculs.find((c) => c.key === 'financement.enveloppeAugmentee');
  assert.deepEqual(lu(), { key: 'financement.enveloppeAugmentee', formule: 'siInconnu(enveloppe, 0) + ajout', decimales: 0, unite: 'EUR', entrees: ['enveloppe', 'ajout'] });
  await admin.setParameter('calcul.financement.enveloppeAugmentee', { value: 'enveloppe + ajout', expectedRevision: 0 });
  assert.equal(lu().formule, 'enveloppe + ajout', 'la formule réglée est servie au site');
  const { reinitialiserCalculs } = await import('../../m_moteur/api/m_settings/m_calculations.mjs');
  reinitialiserCalculs();
});
