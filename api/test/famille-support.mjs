// Support des tests de Budget Famille : un site servi en HTTP et un foyer de quatre comptes, joints par le seul CHUB.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as attendre } from 'node:timers/promises';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { key, makeSocle, makeUser } from './helpers.mjs';

/** Un site en mode local, son client CHUB, et l'écoute du flux d'un compte ; `sur` : un socle déjà ouvert, sinon une base neuve. */
export async function servirSite(t, sur = null) {
  const { socle, pgUrl } = sur ?? await makeSocle();
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await handler.ready;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const coupures = [];
  t.after(async () => {
    for (const ac of coupures) ac.abort();
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });
  const client = createChubClient({ base, catalogue: CHUB_CATALOGUE });

  /** Envoie une demande `CHUB.FAMILLE.<code>` pour un compte ; le statut attendu est contrôlé, les données sont rendues. */
  const dire = async (userId, code, { entree = {}, contexte = {}, statut } = {}) => {
    const reponse = await client.demande(`CHUB.FAMILLE.${code}`, { userId, entree, contexte });
    const attendu = statut ?? (reponse.status === 201 ? 201 : 200);
    assert.equal(reponse.status, attendu, `${code} : ${JSON.stringify(reponse)?.slice(0, 600)}`);
    return reponse.donnees ?? reponse;
  };
  const lire = (userId, code, entree = {}) => dire(userId, code, { entree });
  const creer = (userId, code, entree = {}, contexte = {}) => dire(userId, code, { entree, contexte: { requestKey: key('famille'), ...contexte } });
  /** Une demande refusée : rend son code d'erreur. */
  const refus = async (userId, code, entree = {}, contexte = {}) => {
    const reponse = await client.demande(`CHUB.FAMILLE.${code}`, { userId, entree, contexte });
    assert.ok(reponse.status >= 400, `${code} aurait dû être refusé`);
    return reponse;
  };

  /** Télécharge un export par la seule porte prévue pour les fichiers. */
  const telecharger = (userId, code, entree = {}) => fetch(`${base}/api/chub/telecharger`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-user-id': userId }, body: JSON.stringify({ demande: `CHUB.FAMILLE.${code}`, entree }),
  });

  const ecouter = async (userId) => {
    const ac = new AbortController();
    coupures.push(ac);
    const flux = await fetch(`${base}/api/chub/flux?user=${userId}`, { signal: ac.signal });
    const recus = [];
    (async () => {
      let reste = '';
      for await (const morceau of flux.body.pipeThrough(new TextDecoderStream())) {
        const blocs = (reste + morceau).split('\n\n');
        reste = blocs.pop();
        for (const bloc of blocs) {
          const [, nom, data] = /^event: (\w+)\ndata: (.*)$/s.exec(bloc) ?? [];
          if (nom) recus.push({ nom, ...JSON.parse(data) });
        }
      }
    })().catch(() => {});
    for (let i = 0; i < 100 && !recus.length; i += 1) await attendre(10);
    return recus;
  };
  return { socle, pgUrl, base, client, dire, lire, creer, refus, telecharger, ecouter };
}

/** Quatre comptes et leur foyer : deux parents pilotes et deux enfants contributeurs ; le logement et le reste à 60/40. */
export async function creerFoyer(site, { demarrage = '2026-10-01', cle = 'pourcentages' } = {}) {
  const compte = {};
  for (const nom of ['Alice', 'Bruno', 'Chloé', 'Dany', 'Étranger']) compte[nom] = (await makeUser(site.socle, { label: nom })).ctx.userId;
  await site.creer(compte.Alice, 'FOYER.CREER', { nom: 'Les Martin', demarrage, ancrage: 1, cle: 'parts_egales', argentDePoche: true, pilote: { nom: 'Alice', revenuMensuel: 3000 } });
  const invites = [['Bruno', { role: 'parent_pilote', revenuMensuel: 2000 }], ['Chloé', { role: 'membre_contributeur', argentDePoche: 40 }], ['Dany', { role: 'membre_contributeur' }]];
  for (const [nom, profil] of invites) {
    const { membreId } = await site.creer(compte.Alice, 'MEMBRES.INVITER', { nom, ...profil });
    const { membres } = await site.lire(compte.Alice, 'MEMBRES.LIRE');
    await site.dire(compte[nom], 'MEMBRES.REJOINDRE', { entree: { code: membres.find((m) => m.id === membreId).codeInvitation } });
  }
  const { foyer, membres } = await site.lire(compte.Alice, 'FOYER.LIRE');
  const membre = Object.fromEntries(membres.map((m) => [m.nom, m.id]));
  if (cle === 'pourcentages') {
    await site.dire(compte.Alice, 'CLES.CONFIGURER', { entree: { cle, parts: [{ membreId: membre.Alice, part: 60 }, { membreId: membre.Bruno, part: 40 }] }, contexte: { expectedRevision: foyer.revision } });
  }
  const { postes } = await site.lire(compte.Alice, 'BUDGET.LIRE');
  return { compte, membre, poste: Object.fromEntries(postes.map((p) => [p.nom, p])) };
}
