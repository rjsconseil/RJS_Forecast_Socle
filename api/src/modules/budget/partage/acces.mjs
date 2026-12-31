// Budget partagé : lignes calculées par la base (lectures nommées) et objets rendus dans le vocabulaire du contrat.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { masquer } from '../../../../../m_moteur/api/m_validation.mjs';
import { closuresOf, cycleLinkOf } from '../cycles.mjs';
import { capsMapOf } from '../plafonds.mjs';
import { CADRE, CLOTURE, FOYER, MOUVEMENT, PART, PARTICIPANT, PIECE, POSTE, SERIE } from './vocabulaire.mjs';

export function createAccesPartage(socle) {
  const { om } = socle;
  const lignes = (etat, nom) => [...socle.lecture(etat, nom).toutes().values()];
  const ligne = (etat, nom, id) => socle.lecture(etat, nom).get(id) ?? null;

  // ---------- objets ----------

  /** Le budget partagé de la partition (un seul), tel qu'il est rangé. */
  const budgetDe = (etat, ctx) => om.by(etat, 'budget', 'userId', ctx.userId).find((b) => b.shared) ?? null;
  /** Le cadre de ses cycles : jour d'ancrage et date de départ. */
  const cadreDe = (etat, ctx) => cycleLinkOf(etat, budgetDe(etat, ctx)?.id);
  function foyerDe(etat, ctx) {
    const [budget, cadre] = [budgetDe(etat, ctx), cadreDe(etat, ctx)];
    return budget && { ...FOYER.lire(budget), ...Object.fromEntries(Object.entries(CADRE).map(([champ, colonne]) => [champ, cadre[colonne]])) };
  }
  const partages = (etat, ctx, kind) => om.by(etat, kind, 'userId', ctx.userId).filter((o) => o.shared);
  /** Un objet du budget partagé, ou `null` : une ligne d'un autre budget de la même partition n'en est pas un. */
  const trouver = (etat, kind, id) => { const o = om.get(etat, kind, id); return o?.shared ? o : null; };
  const exiger = (etat, ctx, kind, id) => om.owned(etat, kind, id, ctx.userId, { reserve: true });

  /** Le poste que désigne une saisie, ou `null` quand elle n'en donne pas. */
  function posteDesigne(etat, ctx, id, nullable = true) {
    const posteId = om.reference(etat, { field: 'posteId', id, kinds: 'costCenter', userId: ctx.userId, nullable });
    if (posteId && !trouver(etat, 'costCenter', posteId)) fail('REFERENCE_NOT_FOUND', "L'objet référencé par posteId n'existe pas.", { field: 'posteId', id });
    return posteId;
  }

  const participants = (etat, ctx) => om.by(etat, 'budgetParticipant', 'userId', ctx.userId).map(PARTICIPANT.lire);
  const participant = (etat, id) => { const p = om.get(etat, 'budgetParticipant', id); return p && PARTICIPANT.lire(p); };
  /** Un poste et son plafond, tenu à part comme celui de tout budget. */
  const lirePoste = (etat, p, plafonds = capsMapOf(etat, p.budgetId)) => ({ ...POSTE.lire(p), plafondCents: plafonds[p.id] ?? null });
  const postes = (etat, ctx) => { const plafonds = capsMapOf(etat, budgetDe(etat, ctx)?.id); return partages(etat, ctx, 'costCenter').map((p) => lirePoste(etat, p, plafonds)); };
  const poste = (etat, id) => { const p = trouver(etat, 'costCenter', id); return p && lirePoste(etat, p); };
  const posteExige = (etat, ctx, id) => lirePoste(etat, exiger(etat, ctx, 'costCenter', id));
  const parts = (etat, ctx) => om.by(etat, 'budgetShare', 'userId', ctx.userId).map(PART.lire);
  const series = (etat, ctx) => partages(etat, ctx, 'recurrence').map(SERIE.lire);
  const mouvements = (etat, ctx) => partages(etat, ctx, 'operation').map(MOUVEMENT.lire);
  const mouvement = (etat, id) => { const m = trouver(etat, 'operation', id); return m && MOUVEMENT.lire(m); };
  const pieces = (etat, mouvementId) => om.by(etat, 'operationAttachment', 'operationId', mouvementId).map(PIECE.lire);
  const clotures = (etat, ctx) => closuresOf(etat, cadreDe(etat, ctx)?.id).map(CLOTURE.lire);

  // ---------- cycles ----------

  const cycles = (etat) => lignes(etat, 'partageCycles').filter((c) => c.perimetre === 'tout');
  /** Le cycle (tout le budget) qui contient un jour, ou `null` hors de la période suivie. */
  const cycleDuJour = (etat, jour) => cycles(etat).find((c) => c.debut <= jour && jour <= c.fin) ?? null;
  const cycleCourant = (etat) => cycles(etat).find((c) => c.phase === 'courant') ?? null;

  /** Un cycle pour qui ne voit pas le budget complet : ses dates, son avancement et le solde prévu, sans ses autres montants. */
  const cycleEnSynthese = (cycle) => masquer(cycle, ['id', 'cle', 'debut', 'fin', 'phase', 'clos', 'joursTotal', 'joursEcoules', 'joursRestants', 'soldeProjeteCents']);

  /** Le cycle d'une écriture : il existe et n'est pas clos. */
  function cycleOuvert(etat, jour, champ) {
    const cycle = cycleDuJour(etat, jour);
    if (!cycle) fail('VALIDATION', 'Cette date est hors de la période suivie par le foyer.', { field: champ, jour });
    if (cycle.clos) fail('PERIOD_CLOSED', 'Ce cycle est clos : ses comptes ne changent plus. Choisis une date dans un cycle ouvert.', { field: champ, cycle: cycle.cle });
    return cycle;
  }

  return {
    lignes, ligne, budgetDe, cadreDe, foyerDe, exiger, posteDesigne, participants, participant, lirePoste, postes, poste, posteExige, parts, series, mouvements, mouvement, pieces, clotures, cycles, cycleDuJour, cycleCourant, cycleEnSynthese, cycleOuvert,
  };
}
