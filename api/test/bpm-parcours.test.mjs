// Le parcours du cycle (bloc `parcours` de la gestion du projet de vie) : cinq étapes, leur état, la prochaine à faire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, makeSocle, vue } from './helpers.mjs';
import { texteDuSite } from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import { ETAPES_DU_PARCOURS, PRIORITE_DU_PARCOURS, parcoursOf } from '../src/modules/mon-projet-de-vie/parcours.mjs';

const etatDe = (p, cle) => p.etapes.find((e) => e.cle === cle);

/** Volets minimaux d'un cycle en cours sans rien à faire. */
const volets = (over = {}) => ({
  cycle: { status: 'active', reading: 'current', period: { key: '2026-11' }, days: { left: 20 } },
  natures: { indispensable: { overCount: 0 }, courante: { overCount: 0 } },
  budgetType: { empty: false },
  dueSoon: { lines: [], lateCount: 0 },
  projects: { pendingRequests: [], taskRequestCount: 0, deficitCount: 0 },
  results: { toCloseCount: 0 },
  patrimoine: { stockCents: 100000, objectiveCents: 500000 },
  ...over,
});

test('parcours : cinq étapes dans l’ordre, rien à faire → vivre, phrases composées par RJSF TM', () => {
  const p = parcoursOf(volets(), { clotureProche: 3 });
  assert.deepEqual(p.etapes.map((e) => e.cle), [...ETAPES_DU_PARCOURS]);
  assert.deepEqual(p.etapes.map((e) => e.ordre), [1, 2, 3, 4, 5]);
  assert.ok(p.etapes.every((e) => e.etat === 'a-jour'), 'tout est à jour');
  assert.equal(p.prochaine, 'vivre', 'sans rien à faire, le geste du quotidien');
  assert.equal(etatDe(p, 'cloturer').texte, '20 jours restants avant la clôture.');
  assert.ok(p.etapes.every((e) => e.texte && !e.texte.includes('{')), 'chaque phrase est composée');
});

test('parcours : chaque étape passe à faire ou à surveiller selon ses volets', () => {
  const cas = [
    [{ cycle: { status: 'to_configure', reading: null, period: null, days: null } }, 'preparer', 'a-faire', 'message.parcours.preparer.cycle'],
    [{ budgetType: { empty: true } }, 'preparer', 'a-faire', 'message.parcours.preparer.budget'],
    [{ natures: { indispensable: { overCount: 1 }, courante: { overCount: 2 } } }, 'preparer', 'a-surveiller', 'message.parcours.preparer.plafonds', 3],
    [{ dueSoon: { lines: [{ status: 'late' }], lateCount: 1 } }, 'vivre', 'a-faire', 'message.parcours.vivre.retards', 1],
    [{ dueSoon: { lines: [{ status: 'due' }, { status: 'due' }], lateCount: 0 } }, 'vivre', 'a-faire', 'message.parcours.vivre.aujourdhui', 2],
    [{ projects: { pendingRequests: [{}], taskRequestCount: 2, deficitCount: 0 } }, 'projets', 'a-faire', 'message.parcours.projets.decisions', 3],
    [{ projects: { pendingRequests: [], taskRequestCount: 0, deficitCount: 1 } }, 'projets', 'a-surveiller', 'message.parcours.projets.deficit', 1],
    [{ results: { toCloseCount: 2 } }, 'cloturer', 'a-faire', 'message.parcours.cloturer.aCloturer', 2],
    [{ cycle: { status: 'active', reading: 'current', period: {}, days: { left: 3 } } }, 'cloturer', 'a-surveiller', 'message.parcours.cloturer.proche', 3],
    [{ patrimoine: { stockCents: null, objectiveCents: null } }, 'patrimoine', 'a-faire', 'message.parcours.patrimoine.pointDeDepart'],
    [{ patrimoine: { stockCents: 0, objectiveCents: null } }, 'patrimoine', 'a-faire', 'message.parcours.patrimoine.objectif'],
  ];
  for (const [over, cle, etat, raison, nombre = null] of cas) {
    const e = etatDe(parcoursOf(volets(over), { clotureProche: 3 }), cle);
    assert.deepEqual([e.etat, e.texte, e.nombre], [etat, texteDuSite(raison, { nombre }), nombre], `${cle} : ${raison}`);
  }
  // Le seuil réglé décide de « clôture proche ».
  const loin = volets({ cycle: { status: 'active', reading: 'current', period: {}, days: { left: 3 } } });
  assert.equal(etatDe(parcoursOf(loin, { clotureProche: 2 }), 'cloturer').etat, 'a-jour');
});

test('parcours : la prochaine étape suit l’ordre de priorité (clôture d’abord)', () => {
  assert.deepEqual([...PRIORITE_DU_PARCOURS], ['cloturer', 'preparer', 'vivre', 'projets', 'patrimoine']);
  const tout = volets({
    budgetType: { empty: true },
    dueSoon: { lines: [], lateCount: 1 },
    projects: { pendingRequests: [{}], taskRequestCount: 0, deficitCount: 0 },
    results: { toCloseCount: 1 },
    patrimoine: { stockCents: 0, objectiveCents: null },
  });
  assert.equal(parcoursOf(tout, { clotureProche: 3 }).prochaine, 'cloturer');
  assert.equal(parcoursOf({ ...tout, results: { toCloseCount: 0 } }, { clotureProche: 3 }).prochaine, 'preparer');
  assert.equal(parcoursOf({ ...tout, results: { toCloseCount: 0 }, budgetType: { empty: false } }, { clotureProche: 3 }).prochaine, 'vivre');
  assert.equal(parcoursOf(volets({ patrimoine: { stockCents: 0, objectiveCents: null } }), { clotureProche: 3 }).prochaine, 'patrimoine');
  // Une étape « à surveiller » ne devient pas la prochaine.
  assert.equal(parcoursOf(volets({ projects: { pendingRequests: [], taskRequestCount: 0, deficitCount: 2 } }), { clotureProche: 3 }).prochaine, 'vivre');
});

test('parcours : lu dans la gestion du projet de vie, le seuil réglé dans Réglages s’applique', async (t) => {
  const { socle: s } = await makeSocle(); t.after(() => s.close());
  const { ctx } = await camille(s);
  const life = () => s.modules['mon-projet-de-vie'].life.lifeManagement(ctx);
  const p = life().parcours;
  assert.deepEqual(p.etapes.map((e) => e.cle), [...ETAPES_DU_PARCOURS]);
  assert.ok(ETAPES_DU_PARCOURS.includes(p.prochaine));
  const jours = life().cycle.days.left;
  const admin = s.modules.administration;
  const rev = admin.seuils({}).parameters.find((x) => x.key === 'seuil.parcours.clotureProche').revision;
  await admin.setParameter('seuil.parcours.clotureProche', { value: Math.min(15, jours), expectedRevision: rev });
  if (jours <= 15) assert.equal(etatDe(life().parcours, 'cloturer').etat, 'a-surveiller', 'fin du cycle dans le seuil réglé');
  // Un cycle terminé non clôturé passe la clôture en tête.
  await at('2027-01-15', async () => {
    await vue(s);
    const q = s.modules['mon-projet-de-vie'].life.lifeManagement(ctx).parcours;
    assert.equal(etatDe(q, 'cloturer').etat, 'a-faire');
    assert.equal(q.prochaine, 'cloturer');
  });
});
