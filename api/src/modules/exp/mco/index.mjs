// Sous-module EP_MCO_ : État MCO SQL, Synchronisation nuit.json, Sauvegardes 3-2-1, Rituels & Rotations de secrets.
// Sécurité : aucune valeur de secret n'est jamais acceptée ni stockée dans EP_MCO_secret_rotations.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../../m_moteur/api/m_clock.mjs';
import { text } from '../../../../../m_moteur/api/m_validation.mjs';
import { lireNuitsLocales, prochaineEcheanceRituel, prochaineRotationSecret } from '../utilitaires.mjs';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));

export function ep_mco_creerServiceMco({ om, stateOf, lecture, exige }) {
  const etatDefaut = (instanceId) => ({
    id: instanceId ?? 'global',
    rpoEffectifHeures: null,
    nuitsTotal30j: 0,
    nuitsOk30j: 0,
    tauxReussiteNuits30jPct: 100,
    sauvegardesTotal: 0,
    sauvegardesRestaurationVerifiee: 0,
    regle321Conforme: false,
    rituelsTotal: 0,
    rituelsEnRetard: 0,
    rotationsTotal: 0,
    rotationsDues: 0,
    secretsEnAttenteRetrait: 0,
  });

  return {
    lireEtatMco(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const etatMap = lecture(state, 'epMcoEtat').toutes();
      const etat = instanceId ? (etatMap.get(instanceId) ?? etatDefaut(instanceId)) : etatDefaut(null);
      const nuits = om.list(state, 'ep_mco_night')
        .filter((n) => !instanceId || n.instanceId === instanceId)
        .sort((a, b) => String(b.ranAt ?? '').localeCompare(String(a.ranAt ?? '')))
        .slice(0, 60);
      return { instanceId, etat, nuits };
    },

    synchroniserNuits(ctx, input = {}) {
      exige(ctx);
      const local = lireNuitsLocales();
      return om.command('exp.mco.nuits.synchroniser', ctx, input, (tx) => {
        const instances = om.list(tx.draft, 'ep_exp_instance');
        const cible = input.instanceId
          ? om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId)
          : (instances.find((i) => i.isLocal) ?? instances[0]);
        const instance = om.owned(tx.draft, 'ep_exp_instance', cible?.id, tx.userId);

        const existantes = om.list(tx.draft, 'ep_mco_night').filter((n) => n.instanceId === instance.id);
        const dejaVues = new Set(existantes.map((n) => `${n.ranAt ?? ''}|${n.backupFile ?? ''}`));
        const importees = [];
        for (const n of local.nuits) {
          const cle = `${n.ranAt ?? ''}|${n.backupFile ?? ''}`;
          if (dejaVues.has(cle)) continue;
          dejaVues.add(cle);
          const created = om.create(tx, 'ep_mco_night', {
            instanceId: instance.id,
            ranAt: n.ranAt || tx.now,
            durationMs: n.durationMs,
            nightState: n.nightState,
            backupFile: n.backupFile,
            backupBytes: n.backupBytes,
            restoreOk: n.restoreOk,
            checksCount: n.checksCount,
            anomaliesCount: n.anomaliesCount,
            details: n.details,
          });
          importees.push(created);
        }
        return {
          instanceId: instance.id,
          fichierPresent: local.present,
          importees: importees.length,
          nuits: importees,
        };
      }, { creation: true });
    },

    listerSauvegardes(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_mco_backup')
        .filter((b) => (!query.instanceId || b.instanceId === query.instanceId)
          && (!query.location || b.location === query.location))
        .sort((a, b) => String(b.capturedAt ?? '').localeCompare(String(a.capturedAt ?? '')));
      return { items };
    },

    enregistrerSauvegarde(ctx, input) {
      exige(ctx);
      return om.command('exp.mco.sauvegarde.enregistrer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId);
        const backup = om.create(tx, 'ep_mco_backup', {
          instanceId: instance.id,
          location: input.location ?? 'local',
          encrypted: booleenOptionnel(input.encrypted, false),
          fileName: text('fileName', input.fileName, { required: true }),
          sizeBytes: input.sizeBytes ?? 0,
          sha256: texteOptionnel(input.sha256),
          verifiedRestore: booleenOptionnel(input.verifiedRestore, false),
          capturedAt: input.capturedAt || tx.now,
          notes: texteOptionnel(input.notes),
        });
        return { backupId: backup.id, backup };
      }, { creation: true });
    },

    listerRituels(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_mco_ritual')
        .filter((r) => (!query.instanceId || r.instanceId === query.instanceId)
          && (!query.cadence || r.cadence === query.cadence))
        .sort((a, b) => a.code.localeCompare(b.code));
      return { items };
    },

    acquitterRituel(ctx, id, input = {}) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.mco.rituel.acquitter', ctx, input, {
        kind: 'ep_mco_ritual',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => ({
          lastDoneAt: tx.now,
          nextDueAt: input.nextDueAt || prochaineEcheanceRituel(cur.cadence, today()),
          lastNote: texteOptionnel(input.note, `Acquitté le ${today()}`),
          ...(input.owner !== undefined ? { owner: texteOptionnel(input.owner) } : {}),
        }),
        apres: (_tx, obj) => ({ ritual: obj }),
      });
    },

    listerSecrets(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_mco_secret_rotation')
        .filter((s) => (!query.instanceId || s.instanceId === query.instanceId)
          && (!query.secretCategory || s.secretCategory === query.secretCategory))
        .sort((a, b) => String(b.rotatedAt ?? '').localeCompare(String(a.rotatedAt ?? '')));
      return { items };
    },

    noterRotationSecret(ctx, input) {
      exige(ctx);
      if (input?.secret !== undefined || input?.secretValue !== undefined || input?.value !== undefined) {
        fail('VALIDATION', 'Sécurité : aucune valeur de secret ne peut être transmise ni stockée en base.');
      }
      return om.command('exp.mco.secret.noter_rotation', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId);
        const secretCategory = text('secretCategory', input.secretCategory, { required: true });
        const rotation = om.create(tx, 'ep_mco_secret_rotation', {
          instanceId: instance.id,
          secretCategory,
          rotatedAt: input.rotatedAt || tx.now,
          previousRemovedAt: input.previousRemovedAt || null,
          nextDueAt: input.nextDueAt || prochaineRotationSecret(secretCategory, today()),
          owner: texteOptionnel(input.owner, ctx.identity?.email ?? 'exploitant'),
          notes: texteOptionnel(input.notes),
        });
        return { rotationId: rotation.id, rotation };
      }, { creation: true });
    },
  };
}
