// Sous-module EXP_I_ : Journal des déploiements & Contrôles de réception sûrs en lecture seule.
import { text } from '../../../moteur/m_validation.mjs';
import { STATUTS_EXP } from '../etats.mjs';
import { COLLECTIONS_EXP_OPERATIONS } from '../schemas.mjs';
import { executerVerificationsLocalesSures } from '../utilitaires.mjs';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));

export function creerServiceInstall({ om, stateOf, exige }) {
  return {
    listerDeploiements(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'expDeployment')
        .filter((d) => (!query.instanceId || d.instanceId === query.instanceId)
          && (!query.status || d.status === query.status))
        .sort((a, b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')));
      return { items };
    },

    enregistrerDeploiement(ctx, input) {
      exige(ctx);
      return om.command('exp.install.deploiement.enregistrer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'expInstance', input.instanceId, tx.userId);
        const status = input.status ?? STATUTS_EXP.deploiement.reussi;
        const termine = status === STATUTS_EXP.deploiement.reussi
          || status === STATUTS_EXP.deploiement.echec
          || status === STATUTS_EXP.deploiement.rollback
          || status === STATUTS_EXP.deploiement.annule;
        const deployment = om.create(tx, 'expDeployment', {
          instanceId: instance.id,
          source: input.source ?? 'github',
          targetRef: text('targetRef', input.targetRef, { required: true }),
          commitSha: texteOptionnel(input.commitSha),
          dryRun: booleenOptionnel(input.dryRun, false),
          dbMigrated: booleenOptionnel(input.dbMigrated, false),
          status,
          startedAt: input.startedAt || tx.now,
          finishedAt: input.finishedAt || (termine ? tx.now : null),
          summary: texteOptionnel(input.summary, `Déploiement ${input.targetRef} (${status})`),
          details: input.details && typeof input.details === 'object' ? input.details : {},
        });
        return { deploymentId: deployment.id, deployment };
      }, { creation: true });
    },

    listerControles(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'expCheck')
        .filter((c) => (!query.instanceId || c.instanceId === query.instanceId)
          && (!query.checkType || c.checkType === query.checkType))
        .sort((a, b) => String(b.checkedAt ?? '').localeCompare(String(a.checkedAt ?? '')));
      return { items };
    },

    /**
     * Exécute des vérifications locales sûres en lecture seule (aucune commande shell arbitraire)
     * et archive le rapport horodaté dans EXP_I_checks.
     */
    executerControleLocal(ctx, input = {}) {
      exige(ctx);
      return om.command('exp.install.controle.executer_local', ctx, input, (tx) => {
        const instances = om.list(tx.draft, 'expInstance');
        const cible = input.instanceId
          ? om.owned(tx.draft, 'expInstance', input.instanceId, tx.userId)
          : (instances.find((i) => i.isLocal) ?? instances[0]);
        const instance = om.owned(tx.draft, 'expInstance', cible?.id, tx.userId);

        const bilan = executerVerificationsLocalesSures({
          tablesOperations: COLLECTIONS_EXP_OPERATIONS.length,
          anomaliesDb: 0,
        });
        const check = om.create(tx, 'expCheck', {
          instanceId: instance.id,
          checkType: input.checkType ?? 'controle_local',
          status: bilan.status,
          attestationSha256: bilan.attestationSha256,
          passedCount: bilan.passedCount,
          failedCount: bilan.failedCount,
          summary: bilan.summary,
          details: bilan.details,
          checkedAt: tx.now,
        });
        return { checkId: check.id, check };
      }, { creation: true });
    },
  };
}
