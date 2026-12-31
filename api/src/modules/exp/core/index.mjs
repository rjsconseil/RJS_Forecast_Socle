// Sous-module EP_EXP_ : Core, Inventaire des instances Forecast, Synthèse SQL et Manifestes forecast-instance.yaml.
import { text } from '../../../../../m_moteur/api/m_validation.mjs';
import { EP_EXP_STATUTS } from '../etats.mjs';
import { validerManifesteYaml } from '../utilitaires.mjs';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));

export function ep_exp_creerServiceCore({ om, stateOf, lecture, exige }) {
  const lireSyntheseMap = (state) => lecture(state, 'epExpSynthese').toutes();

  return {
    listerInstances(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const synMap = lireSyntheseMap(state);
      const items = om.list(state, 'ep_exp_instance')
        .filter((i) => (!query.environment || i.environment === query.environment)
          && (!query.status || i.status === query.status))
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code))
        .map((i) => ({ ...i, synthese: synMap.get(i.id) ?? null }));
      return { items };
    },

    creerInstance(ctx, input) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.core.instance.creer', ctx, input, {
        kind: 'ep_exp_instance',
        mode: 'create',
        fields: {
          code: text('code', input.code, { required: true }),
          label: text('label', input.label, { required: true }),
          environment: input.environment ?? 'staging',
          installMode: input.installMode ?? 'M3',
          baseUrl: texteOptionnel(input.baseUrl),
          pgVersion: texteOptionnel(input.pgVersion, '17'),
          nodeVersion: texteOptionnel(input.nodeVersion, process.version),
          appVersion: texteOptionnel(input.appVersion, '1.3.0'),
          status: input.status ?? EP_EXP_STATUTS.instance.actif,
          isLocal: booleenOptionnel(input.isLocal, false),
          notes: texteOptionnel(input.notes),
        },
        apres: (_tx, obj) => ({ instanceId: obj.id, instance: obj }),
      });
    },

    modifierInstance(ctx, id, input) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.core.instance.modifier', ctx, input, {
        kind: 'ep_exp_instance',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: () => ({
          ...(input.label !== undefined ? { label: text('label', input.label, { required: true }) } : {}),
          ...(input.environment !== undefined ? { environment: input.environment } : {}),
          ...(input.installMode !== undefined ? { installMode: input.installMode } : {}),
          ...(input.baseUrl !== undefined ? { baseUrl: texteOptionnel(input.baseUrl) } : {}),
          ...(input.pgVersion !== undefined ? { pgVersion: texteOptionnel(input.pgVersion) } : {}),
          ...(input.nodeVersion !== undefined ? { nodeVersion: texteOptionnel(input.nodeVersion) } : {}),
          ...(input.appVersion !== undefined ? { appVersion: texteOptionnel(input.appVersion) } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.isLocal !== undefined ? { isLocal: booleenOptionnel(input.isLocal, false) } : {}),
          ...(input.notes !== undefined ? { notes: texteOptionnel(input.notes) } : {}),
        }),
        apres: (_tx, obj) => ({ instance: obj }),
      });
    },

    lireSynthese(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const synMap = lireSyntheseMap(state);
      const etatMcoMap = lecture(state, 'epMcoEtat').toutes();
      const incStatsMap = lecture(state, 'epIncStatistiques').toutes();
      const instanceId = query.instanceId || instances[0]?.id || null;
      const synthese = instanceId ? (synMap.get(instanceId) ?? null) : null;
      const etatMco = instanceId ? (etatMcoMap.get(instanceId) ?? null) : null;
      const incStats = (instanceId ? incStatsMap.get(instanceId) : null) ?? incStatsMap.get('global') ?? null;
      const syntheses = [...synMap.values()];
      return {
        initialise: instances.length > 0,
        instanceId,
        instances: instances.map((i) => ({ ...i, synthese: synMap.get(i.id) ?? null })),
        synthese,
        syntheses,
        etatMco,
        incStats,
      };
    },

    listerManifestes(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_exp_manifest')
        .filter((m) => !query.instanceId || m.instanceId === query.instanceId)
        .sort((a, b) => String(b.validatedAt ?? b.updatedAt ?? '').localeCompare(String(a.validatedAt ?? a.updatedAt ?? '')));
      return { items };
    },

    enregistrerManifeste(ctx, input) {
      exige(ctx);
      const yamlContent = text('yamlContent', input.yamlContent, { required: true });
      const resultat = validerManifesteYaml(yamlContent);
      return om.command('exp.core.manifeste.enregistrer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', input.instanceId, tx.userId);
        const manifest = om.create(tx, 'ep_exp_manifest', {
          instanceId: instance.id,
          versionLabel: text('versionLabel', input.versionLabel, { required: true }),
          yamlContent,
          validationOk: resultat.valid,
          validationErrors: resultat.errors,
          validatedAt: tx.now,
        });
        return { manifestId: manifest.id, manifest, validation: resultat };
      }, { creation: true });
    },

    validerManifeste(ctx, id, input = {}) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.core.manifeste.valider', ctx, input, {
        kind: 'ep_exp_manifest',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => {
          const contenu = input.yamlContent !== undefined ? text('yamlContent', input.yamlContent, { required: true }) : cur.yamlContent;
          const resultat = validerManifesteYaml(contenu);
          return {
            ...(input.versionLabel !== undefined ? { versionLabel: text('versionLabel', input.versionLabel, { required: true }) } : {}),
            yamlContent: contenu,
            validationOk: resultat.valid,
            validationErrors: resultat.errors,
            validatedAt: tx.now,
          };
        },
        apres: (_tx, obj) => ({
          manifest: obj,
          validation: { valid: Boolean(obj.validationOk), errors: obj.validationErrors ?? [] },
        }),
      });
    },
  };
}
