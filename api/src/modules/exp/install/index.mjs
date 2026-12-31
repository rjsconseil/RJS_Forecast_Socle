// Sous-module EP_INS_ : Journal des déploiements & Contrôles de réception sûrs en lecture seule.
import { text } from '../../../../../m_moteur/api/m_validation.mjs';
import { EP_EXP_STATUTS } from '../etats.mjs';
import { EP_EXP_COLLECTIONS_OPERATIONS } from '../schemas.mjs';
import { executerVerificationsLocalesSures } from '../utilitaires.mjs';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));

export function ep_ins_creerServiceInstall({ om, stateOf, exige }) {
  return {
    listerDeploiements(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_ins_deployment')
        .filter((d) => (!query.instanceId || d.instanceId === query.instanceId)
          && (!query.status || d.status === query.status))
        .sort((a, b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')));
      return { items };
    },

    enregistrerDeploiement(ctx, input) {
      exige(ctx);
      return om.command('exp.install.deploiement.enregistrer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId);
        const status = input.status ?? EP_EXP_STATUTS.deploiement.reussi;
        const termine = status === EP_EXP_STATUTS.deploiement.reussi
          || status === EP_EXP_STATUTS.deploiement.echec
          || status === EP_EXP_STATUTS.deploiement.rollback
          || status === EP_EXP_STATUTS.deploiement.annule;
        const deployment = om.create(tx, 'ep_ins_deployment', {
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
      const items = om.list(state, 'ep_ins_check')
        .filter((c) => (!query.instanceId || c.instanceId === query.instanceId)
          && (!query.checkType || c.checkType === query.checkType))
        .sort((a, b) => String(b.checkedAt ?? '').localeCompare(String(a.checkedAt ?? '')));
      return { items };
    },

    /**
     * Exécute des vérifications locales sûres en lecture seule (aucune commande shell arbitraire)
     * et archive le rapport horodaté dans EP_INS_checks.
     */
    executerControleLocal(ctx, input = {}) {
      exige(ctx);
      return om.command('exp.install.controle.executer_local', ctx, input, (tx) => {
        const instances = om.list(tx.draft, 'ep_exp_instance');
        const cible = input.instanceId
          ? om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId)
          : (instances.find((i) => i.isLocal) ?? instances[0]);
        const instance = om.owned(tx.draft, 'ep_exp_instance', cible?.id, tx.userId);

        const bilan = executerVerificationsLocalesSures({
          tablesOperations: EP_EXP_COLLECTIONS_OPERATIONS.length,
          anomaliesDb: 0,
        });
        const check = om.create(tx, 'ep_ins_check', {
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
