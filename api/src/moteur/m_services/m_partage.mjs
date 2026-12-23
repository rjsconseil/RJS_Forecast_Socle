// Partition partagée : la partition d'un compte (l'hôte), ouverte à d'autres comptes (les membres) pour UN module.
//
// Le module le déclare ; le moteur n'en connaît ni le métier ni les noms :
//   partage: {
//     collection: 'groupMembers',   // les membres (nature du module, ou d'un module dont il dépend), chez l'hôte
//     compte: 'accountId',          // champ : le compte de la personne
//     statut: 'status', actif: 'active',   // le membre n'ouvre la partition que dans cet état
//     invitation: { method: 'POST', path: '/api/groupe/rejoindre', entree: 'code', champ: 'inviteCode' },   // facultatif
//   }
// - La partition d'un compte sans groupe est la sienne : il y crée son groupe, dont il devient l'hôte.
// - Les routes du module reçoivent `ctx = { userId: hôte, acteurId: personne }`. Les autres modules ne changent pas :
//   un membre n'atteint rien d'autre dans la partition de l'hôte.
// - L'invitation est la seule route ouverte à un compte qui n'est pas encore membre : son code désigne la partition.
import { fail } from '../m_erreurs.mjs';

const RE_CHAMP = /^[a-zA-Z][a-zA-Z0-9]*$/;

/** Contrôle la déclaration `partage` d'un module, au démarrage : collection à lui ou à une de ses dépendances, champs nommés. */
export function verifierPartage(mod, modules = new Map()) {
  const p = mod.partage;
  if (!p) return null;
  const refus = (quoi) => { throw new Error(`Partage invalide sur ${mod.id} : ${quoi}.`); };
  if (mod.level !== 3) refus('seule une application (niveau 3) ouvre la partition de son hôte');
  const portees = [mod, ...(mod.dependsOn ?? []).map((id) => modules.get(id))];
  if (!portees.some((m) => Object.values(m?.kinds ?? {}).some((k) => k.collection === p.collection))) refus(`la collection ${p.collection} n’est pas la sienne`);
  for (const champ of [p.compte, p.statut]) if (!RE_CHAMP.test(champ ?? '')) refus('les champs compte et statut sont obligatoires');
  if (typeof p.actif !== 'string' || !p.actif) refus('la valeur du statut actif est obligatoire');
  if (p.invitation && (!RE_CHAMP.test(p.invitation.champ ?? '') || !RE_CHAMP.test(p.invitation.entree ?? '') || !p.invitation.path)) refus('invitation incomplète');
  return p;
}

/** Les partages déclarés, et les trois questions que pose la couche HTTP. */
export function createPartages(registry, store) {
  const parModule = new Map();
  for (const mod of registry.modules.values()) {
    const p = verifierPartage(mod, registry.modules);
    if (p) parModule.set(mod.id, p);
  }

  /** L'hôte du groupe dont ce compte est membre actif, ou `null`. */
  async function hoteDuCompte(p, compteId) {
    const membres = (await store.findBy(p.collection, p.compte, compteId)).filter((m) => m[p.statut] === p.actif);
    if (membres.length > 1) fail('UNIQUENESS_VIOLATION', 'Ce compte appartient à plusieurs groupes actifs.', { collection: p.collection });
    return membres[0]?.userId ?? null;
  }

  return {
    concerne: (moduleId) => parModule.has(moduleId),

    /** La partition où exécuter une route du module : celle du groupe, celle de l'invitation, sinon la sienne. */
    async partitionDe(moduleId, { method, pattern, body, compteId }) {
      const p = parModule.get(moduleId);
      if (!p || !compteId) return compteId;
      const hote = await hoteDuCompte(p, compteId);
      if (hote) return hote;
      const inv = p.invitation;
      if (inv && method === inv.method && pattern === inv.path) {
        const code = body?.[inv.entree];
        const [invite] = typeof code === 'string' && code ? await store.findBy(p.collection, inv.champ, code) : [];
        if (!invite) fail('NOT_FOUND', 'Cette invitation n’existe pas ou a déjà servi.', { field: inv.entree });
        return invite.userId;
      }
      return compteId;
    },

    /** Les comptes à prévenir d'un changement de ce module dans la partition de l'hôte (l'hôte compris). */
    async comptesDe(moduleId, hoteId) {
      const p = parModule.get(moduleId);
      if (!p || !hoteId) return null;
      const membres = await store.findBy(p.collection, 'userId', hoteId);
      return [...new Set([hoteId, ...membres.filter((m) => m[p.statut] === p.actif).map((m) => m[p.compte]).filter(Boolean)])];
    },

    /** Les partitions qu'un compte partage en dehors de la sienne : leur révision compte à la reprise de son flux. */
    async partitionsPartagees(compteId) {
      const out = new Set();
      for (const p of parModule.values()) {
        const hote = await hoteDuCompte(p, compteId);
        if (hote && hote !== compteId) out.add(hote);
      }
      return [...out];
    },
  };
}
