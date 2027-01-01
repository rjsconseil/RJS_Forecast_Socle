// Administration (transverse) : paramètres effectifs, formules des chiffres présentés,
// journal des écritures et supervision des erreurs. Les invariants ne sont jamais des paramètres.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { scan as scanEcrans } from '../../../../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';
import { FORMULA_FUNCTIONS, parseFormula, referencesOf } from '../../../../m_moteur/api/m_validation.mjs';
import { METRIC_LABEL_PREFIX, METRIC_PARAM_PREFIX } from '../../../../m_moteur/api/m_settings/m_metrics.mjs';
import '../../../../shared/produit/etats.mjs';
import '../../../../shared/produit/diagnostics.mjs';
import '../../../../shared/produit/listes.mjs';
import '../../produit/calculs/index.mjs';
import '../../produit/champs.mjs';
import { CHAMP_LABEL_PREFIX, CHAMPS } from '../../../../m_moteur/api/m_settings/m_fields.mjs';
import { registreDesSaisies } from '../../../../m_moteur/api/m_settings/m_input_fields.mjs';
import { champFigeDe, champsFigesDe, patchDeCorrection, vueDuChampFige } from '../../../../m_moteur/api/m_settings/m_frozen_fields.mjs';
import { expectedRevisionOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { CALCUL_LABEL_PREFIX, CALCUL_PARAM_PREFIX, CALCUL_SOURCE_PREFIX, calculsDeclares, estCalculServeur, exempleDe, formulesDuSite, registerCalculsServeur, reinitialiserCalculs, sourceEnVigueur, sourcesPossibles, synchroniserCalculs } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { apparenceOf, choixDApparence, registerApparence } from '../../../../m_moteur/api/m_settings/m_appearance.mjs';
import { CHUB_INTERFACE_PARAM, chubInterfaceOf, registerChubInterface } from '../../../../m_moteur/api/m_settings/m_chub.mjs';
import { CHUB_CATALOGUE, CHUB_EXPOSITIONS } from '../../produit/chub-catalogue.mjs';
import { lireChampsChub } from '../../produit/chub-champs.mjs';
import { FORMULAIRES } from '../../produit/champs-obligatoires.mjs';
import { interfacesDuServeur } from '../../produit/chub-interfaces.mjs';
import { choixDuFormat, formatsOf, registerFormats, reinitialiserFormats, synchroniserFormats } from '../../../../m_moteur/api/m_settings/m_formats.mjs';
import { champsObligatoiresEnVigueur, champsObligatoiresOf, registerChampsObligatoires } from '../../../../m_moteur/api/m_settings/m_required_fields.mjs';
import { registerSeuils, seuilsOf, synchroniserSeuils } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { registerVocabulaire, vocabulaireOf } from '../../../../m_moteur/api/m_settings/m_vocabulary.mjs';
import { declarerNoms, registerRjsfTexte, registerTextes, reinitialiserRjsfTexte, rjsfTexteOf, synchroniserRjsfTexte, textesOf, contenuDuSite, contenusDesInterfaces, interfaceCourante, paquetDeTextes } from '../../../../m_moteur/api/m_services/m_text/m_index.mjs';
import { listesSystemeOf, registerListesSysteme, reinitialiserListes, synchroniserListes } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { droitsEffectifs, TOUTES_LES_FAMILLES, familleDuParametre, NIVEAUX_REGLAGES, validerDroits } from '../../../../m_moteur/api/m_settings/m_rights.mjs';
import { etatDesNuits } from '../../../../m_moteur/api/m_services/m_night.mjs';
import { authorOf, createSnapshot, exportSettings, importSettings, restoreSnapshot, settingsJournal, snapshotList, staleAutoSnapshotIds } from './reglages.mjs';
import { createIntrospection } from './introspection.mjs';
import { createPageModule } from './page-module.mjs';

/** Une valeur jamais administrée est en révision 0 : 0 est donc une version attendue valide. */
/** Le profil de la requête : une préférence se règle toujours pour un profil choisi. */
function profilDe(ctx) {
  if (!ctx?.userId) fail('FORBIDDEN_BY_RULE', 'Choisissez d’abord votre profil : les préférences sont propres à chaque profil.');
  return ctx.userId;
}

/** Libellé d'une valeur de préférence (null : la valeur du site). */
const choixDe = (key) => choixDuFormat(key) ?? choixDApparence(key);
const libelleDeChoix = (key, v) => (v === null || v === undefined ? 'Valeur du site' : choixDe(key)?.find((c) => c.value === v)?.label ?? String(v));

/** Ce que Mon compte montre d'une préférence : sa valeur pour le profil, celle du site, et de quoi l'écrire. */
const vuePreference = (p) => ({ key: p.key, label: p.label, description: p.description, group: p.group, type: p.type, min: p.min, max: p.max,
  choix: choixDe(p.key), value: p.value, valeurDuSite: p.valeurDuSite, propre: Boolean(p.profil?.propre), revision: p.profil?.revision ?? 0, updatedAt: p.profil?.updatedAt ?? null });

function parameterRevisionOf(input) {
  const r = input?.expectedRevision;
  if (!Number.isInteger(r) || r < 0) fail('VALIDATION', 'La version attendue (expectedRevision) est requise.', { field: 'expectedRevision' });
  return r;
}

export default {
  id: 'administration',
  label: 'Administration',
  level: 0,
  systemSettings: true,
  dependsOn: [],
  extensions: {
    chubCatalogue: () => CHUB_CATALOGUE,
    chubExpositions: () => CHUB_EXPOSITIONS,
    chubChamps: () => lireChampsChub(),
    chubFormulaires: () => FORMULAIRES,
  },

  setup(socle) {
    const { om, parameters, metrics } = socle;
    const attacherTableVivante = (reinit, reg, sync) => {
      reinit?.();
      reg(parameters);
      if (sync) socle.lecteurs.push((state) => sync(parameters, state));
    };
    attacherTableVivante(reinitialiserFormats, registerFormats, synchroniserFormats);
    attacherTableVivante(null, registerApparence, null);
    // Chaque jambe choisit parmi ses applications : le même réglage, tenu dans sa propre base.
    const porteDEntree = interfacesDuServeur((id) => socle.registry.modules.has(id) && !socle.registry.modules.get(id).repris);
    attacherTableVivante(null, (p) => registerChubInterface(p, porteDEntree), null);
    attacherTableVivante(null, (p) => registerChampsObligatoires(p, FORMULAIRES), null);
    attacherTableVivante(null, registerSeuils, synchroniserSeuils);
    attacherTableVivante(null, registerVocabulaire, null);
    parameters.register({
      key: 'moteur.journalRetentionJours',
      module: 'administration',
      group: 'Exploitation',
      type: 'integer',
      min: 0,
      max: 3650,
      default: 0,
      unit: 'jours',
      label: 'Rétention du journal des commandes',
      description: 'Nombre de jours conservés dans le journal des commandes lors du travail de la nuit (0 : tout garder sans purge, ou au moins 7 jours).',
      validate: (v) => {
        if (!Number.isInteger(v) || v < 0 || v > 3650 || (v > 0 && v < 7)) {
          fail('VALIDATION', 'Rétention du journal des commandes : 0 (tout garder) ou un entier entre 7 et 3650 jours.', { field: 'value' });
        }
      },
    });
    // RJSF Texte Management, listes système et calculs du serveur : tables vivantes alignées à chaque lecture.
    attacherTableVivante(reinitialiserRjsfTexte, (p) => { registerTextes(p); registerRjsfTexte(p); }, synchroniserRjsfTexte);
    attacherTableVivante(reinitialiserListes, registerListesSysteme, synchroniserListes);
    reinitialiserCalculs();
    for (const d of calculsDeclares()) if (metrics.metrics.has(d.key) || metrics.variables.has(d.key)) throw new Error(`Calcul du serveur ${d.key} : nom déjà pris par le moteur des chiffres.`);
    attacherTableVivante(null, registerCalculsServeur, synchroniserCalculs);
    // Nom de chaque champ du dictionnaire (Réglages › Calculs de base › Dictionnaire des champs), réglable.
    for (const [champ, c] of Object.entries(CHAMPS)) {
      parameters.register({ key: CHAMP_LABEL_PREFIX + champ, module: 'administration', group: 'Libellé · Champs', label: `Libellé : ${c.nom}`,
        description: `Nom affiché du champ ${champ}, partout où le site le montre.`, type: 'text', default: c.nom });
    }
    // Champs saisis (Réglages › Calculs › Champs saisis) : nom et description de chaque entrée demandée à l'utilisateur.
    // Un nombre saisi qui sert de source à un calcul garde le nom du dictionnaire des champs (un seul nom, déjà réglable).
    const saisies = registreDesSaisies();
    // RJSF TM : un trou {nom:<clé>} lit le nom réglé d'une métrique, d'un calcul du serveur, d'un champ (champ.<champ>)
    // ou d'une saisie (saisie.<champ>) ; mêmes clés que le pipe `chiffre` du site (GET /api/reglages/noms-des-chiffres).
    const nomsDesSaisies = new Map(saisies.filter((e) => e.nomDOrigine).map((e) => ['saisie.' + e.champ, e.labelKey]));
    declarerNoms((cle) => {
      if (nomsDesSaisies.has(cle)) return nomsDesSaisies.get(cle);
      const p = 'metric-label.' + cle;
      return !cle.startsWith('saisie.') && parameters.defs.has(p) ? p : null;
    });
    for (const e of saisies) {
      if (!e.champDuDictionnaire && e.nomDOrigine) {
        parameters.register({ key: e.labelKey, module: 'administration', group: 'Libellé · Champs saisis', label: `Libellé : ${e.nomDOrigine}`,
          description: `Nom affiché de l’entrée ${e.champ}, partout où le site la demande.`, type: 'text', default: e.nomDOrigine });
      }
      if (e.descriptionDOrigine) {
        parameters.register({ key: e.descriptionKey, module: 'administration', group: 'Libellé · Champs saisis', label: `Description : ${e.nomDOrigine ?? e.champ}`,
          description: `Ce que l’utilisateur saisit dans l’entrée ${e.champ}.`, type: 'text', default: e.descriptionDOrigine });
      }
    }

    /** Contexte de calcul d'un user, fourni par le niveau applicatif (période, Budget, Patrimoine). */
    function metricContext(state, userId, options = {}) {
      const ext = socle.registry.extensions('metricContext')[0];
      if (!ext) return { state, userId, period: null };
      return ext(state, userId, socle, options);
    }

    function metricRow(state, key) {
      const def = metrics.metrics.get(key);
      const p = parameters.effective(state, METRIC_PARAM_PREFIX + key);
      return {
        key,
        label: metrics.labelOf(state, key),
        defaultLabel: def.label,
        unit: def.unit,
        decimals: def.decimals,
        group: def.group ?? null,
        module: def.module,
        description: def.description ?? null,
        formula: p.value,
        defaultFormula: p.defaultValue,
        references: [...referencesOf(parseFormula(p.value))],
        parameter: { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt, history: p.history },
      };
    }

    /**
     * Les calculs du moteur avec leurs pages, leurs reprises, leur nom réglable et leur évaluation sur la période.
     * `occurrences` compte les pages qui l'affichent et les calculs qui le reprennent ; `repris` dit s'il apparaît au
     * moins deux fois. Sa source est « donnees » quand sa formule ne lit que des données saisies, « chiffres » quand
     * elle reprend d'autres calculs.
     */
    function chiffresDuSite(ctx, { periodKey } = {}) {
      const state = socle.stateOf(ctx);
      const rows = [...metrics.metrics.keys()].map((key) => metricRow(state, key));
      const reusedBy = (key) => rows.filter((r) => r.key !== key && r.references.includes(key)).map((r) => ({ key: r.key, label: r.label }));
      const mctx = metricContext(state, om.requireUser(state, ctx), { periodKey });
      const chiffres = rows
        .map((row) => {
          const usages = metrics.usagesOf(row.key);
          const reprises = reusedBy(row.key);
          const source = row.references.some((r) => metrics.metrics.has(r)) ? 'chiffres' : 'donnees';
          const occurrences = usages.length + reprises.length;
          return { ...row, usages, reusedBy: reprises, source, occurrences, repris: occurrences >= 2 };
        })
        .map((row) => {
          const label = parameters.effective(state, METRIC_LABEL_PREFIX + row.key);
          let evaluation = null;
          try { evaluation = metrics.evaluate(mctx, row.key); } catch (error) { evaluation = { key: row.key, label: row.label, unit: row.unit, decimals: row.decimals, status: 'unavailable', unavailableReason: error.message, value: null, formula: row.formula, explanation: '', inputs: [], period: mctx.period ?? null, parameter: { ...row.parameter, isDefault: row.parameter.origin !== 'administration' } }; }
          return { ...row, labelParameter: { key: label.key, revision: label.revision, origin: label.origin, updatedAt: label.updatedAt }, evaluation };
        });
      return { period: mctx.period ?? null, chiffres: [...chiffres, ...calculsDuServeur(state)], references: metrics.catalog() };
    }

    /** Pages de chaque champ servi, lues dans le contrôle des écrans (sources du site présentes) ; sinon aucune. */
    function pagesDesChamps() {
      let report = null;
      try { report = scanEcrans(); } catch { report = null; }
      const titres = new Map((report?.ecrans ?? []).map((e) => [e.composant, e.titre ?? e.composant]));
      const pages = new Map();
      for (const c of report?.champs ?? []) pages.set(c.champ, (c.ecrans ?? []).map((e) => titres.get(e) ?? e));
      return pages;
    }

    /**
     * Les calculs du serveur, sous la même forme que les métriques : famille « Calculs du serveur · <famille> »,
     * formule modifiable (formule par ligne pour un agrégat, avec sa règle d'origine en clair), évaluation sur un exemple, et les écrans
     * qui affichent les champs qu'ils servent.
     */
    /** La source des lignes d'un agrégat : forme en vigueur, sources possibles et paramètre de choix (s'il y en a un). */
    function sourceDesLignes(state, key) {
      const f = sourceEnVigueur(key);
      const sp = parameters.defs.has(CALCUL_SOURCE_PREFIX + key) ? parameters.effective(state, CALCUL_SOURCE_PREFIX + key) : null;
      return {
        ligne: { cle: f.cle, label: f.label, objet: f.objet.startsWith('agregat:') ? null : f.objet },
        sources: sourcesPossibles(key).map((x) => ({ cle: x.cle, label: x.label, references: Object.keys(x.entrees) })),
        sourceParameter: sp ? { key: sp.key, revision: sp.revision, origin: sp.origin, updatedAt: sp.updatedAt, value: sp.value, defaultValue: sp.defaultValue } : null,
      };
    }

    function calculsDuServeur(state) {
      const pages = pagesDesChamps();
      return calculsDeclares().map((d) => {
        const p = parameters.defs.has(CALCUL_PARAM_PREFIX + d.key) ? parameters.effective(state, CALCUL_PARAM_PREFIX + d.key) : null;
        const ecrans = [...new Set(d.champs.flatMap((c) => pages.get(c) ?? []))].sort();
        const nom = parameters.effective(state, CALCUL_LABEL_PREFIX + d.key);
        const usages = ecrans.map((e) => ({ page: e, label: nom.value }));
        return {
          key: d.key,
          label: nom.value,
          defaultLabel: d.label,
          unit: d.unite,
          decimals: d.unite === 'EUR' ? 2 : d.decimales ?? 4,
          group: `Calculs du serveur · ${d.famille}`,
          module: 'administration',
          description: d.description,
          sorte: d.sorte,
          champs: d.champs,
          formula: p ? p.value : d.regle,
          defaultFormula: p ? p.defaultValue : d.regle,
          references: Object.keys(d.sorte === 'agregat' ? sourceEnVigueur(d.key).entrees : d.entrees),
          ...(d.sorte === 'agregat' ? { regle: d.regle, ...sourceDesLignes(state, d.key) } : {}),
          parameter: p ? { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt, history: p.history } : null,
          labelParameter: { key: nom.key, revision: nom.revision, origin: nom.origin, updatedAt: nom.updatedAt },
          usages,
          reusedBy: [],
          source: 'donnees',
          occurrences: usages.length,
          repris: usages.length >= 2,
          evaluation: { ...exempleDe(d.key), ...(p ? { parameter: { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt, isDefault: p.origin !== 'administration' } } : {}) },
        };
      });
    }

    /**
     * Droits du lecteur sur chaque famille de réglages : un administrateur, ou un profil sans compte (poste de
     * travail), règle tout ; un autre compte a les droits que l'administration lui a donnés (aucun par défaut).
     */
    function droitsDe(ctx) {
      const userId = ctx?.userId ?? null;
      const compteDe = socle.registry.extensions('compteDuUser')[0];
      const account = userId && compteDe ? compteDe(userId, socle) : null;
      return droitsEffectifs(socle.stateOf(ctx), { userId, role: account?.role ?? null, sansCompte: !account });
    }
    const famillesVisibles = (ctx) => Object.entries(droitsDe(ctx)).filter(([, n]) => n !== 'aucun').map(([f]) => f);

    /** Trouve le moteur propriétaire d'une clé de paramètre (principal par défaut, sinon moteur secondaire). */
    const moteurDeParametre = (key) => {
      if (parameters.defs.has(key)) return socle;
      for (const autre of Object.values(socle.moteursSecondaires ?? {})) {
        if (autre?.parameters?.defs?.has(key)) return autre;
      }
      return socle;
    };

    return {
      metricContext,
      droitsDe,
      modules: () => [
        ...socle.registry.describe(),
        ...Object.entries(socle.moteursSecondaires ?? {}).flatMap(([moteur, autre]) =>
          autre.registry.describe().map((d) => ({ ...d, moteur }))),
      ],
      ...createPageModule(socle, { auteur: (ctx) => authorOf(socle.stateOf, ctx), revisionAttendue: parameterRevisionOf }),
      // Les formules et les libellés des chiffres sont servis par le catalogue des métriques. Seuls les paramètres
      // des familles que le lecteur peut voir.
      parameters: (ctx) => {
        const visibles = famillesVisibles(ctx);
        return parameters.effectiveList(socle.stateOf(ctx)).filter((p) => p.type !== 'formula' && !p.key.startsWith(METRIC_LABEL_PREFIX) && visibles.includes(familleDuParametre(p.key)));
      },
      parameter: (ctx, key) => {
        const cible = moteurDeParametre(key);
        if (cible === socle) return parameters.effective(socle.stateOf(ctx), key);
        return cible.store.withinSystem(() => cible.parameters.effective(cible.stateOf(null), key));
      },

      /** `ctx` (facultatif) : l'auteur, noté dans l'historique du paramètre (journal des réglages). */
      async setParameter(key, input, ctx = null) {
        const cible = moteurDeParametre(key);
        cible.parameters.definition(key);
        const by = authorOf(socle.stateOf, ctx);
        return cible.om.command(
          'setParameter',
          null,
          input,
          (tx) => ({ parameter: cible.parameters.write(tx, key, input?.value, { expectedRevision: parameterRevisionOf(input), note: input?.note, by }) }),
          { anonymous: true },
        );
      },

      async resetParameter(key, input, ctx = null) {
        const cible = moteurDeParametre(key);
        cible.parameters.definition(key);
        const by = authorOf(socle.stateOf, ctx);
        // U6 : si une sélection SQL directe existe dans M_interfaces sans surcharge du paramètre, forcer l'écriture
        // isDefault=true pour réinitialiser atomiquement M_interfaces.actif via M_PROC_activate_interface(NULL) et tracer le geste.
        let forceWrite = false;
        if (cible === socle && key === CHUB_INTERFACE_PARAM) {
          const live = await socle.store.readChubInterfaces().catch(() => null);
          forceWrite = Boolean(live?.interfaces?.some((r) => r.actif));
        }
        return cible.om.command(
          'resetParameter',
          null,
          input,
          (tx) => ({
            parameter: cible.parameters.reset(tx, key, {
              expectedRevision: parameterRevisionOf(input),
              by,
              forceWrite,
              ...(forceWrite ? { note: 'Retour à l’interface standard (base et réglage)' } : {}),
            }),
          }),
          { anonymous: true },
        );
      },

      /** Journal des réglages : chaque valeur prise par chaque paramètre, la plus récente d'abord. */
      settingsJournal: (ctx, { limit, offset } = {}) => {
        const parsedLimit = limit === undefined || limit === null || limit === '' ? 200 : Number(limit);
        const boundedLimit = Number.isNaN(parsedLimit) ? 200 : Math.min(5000, Math.max(1, Math.trunc(parsedLimit)));
        const parsedOffset = Number(offset);
        const boundedOffset = Number.isFinite(parsedOffset) ? Math.max(0, Math.trunc(parsedOffset)) : 0;
        return settingsJournal(parameters, socle.stateOf(ctx), {
          limit: boundedLimit,
          offset: boundedOffset,
          familles: famillesVisibles(ctx),
          nomDeLApplication: (id) => socle.servicesApps.application(id)?.libelle ?? id,
        });
      },

      /** Mes droits sur les réglages (le site s'en sert pour proposer les pages et passer en lecture seule). */
      mesDroits: (ctx) => ({ familles: TOUTES_LES_FAMILLES, niveaux: NIVEAUX_REGLAGES, droits: droitsDe(ctx) }),

      /** Les comptes du site et leurs droits sur chaque famille de réglages (administration seule — 0 boucle N+1). */
      async droitsDesComptes() {
        const [users, creds, rightsState] = await Promise.all([
          socle.store.directory(),
          socle.store.allOf('credentials'),
          socle.store.withinSystem(() => socle.stateOf(null)),
        ]);
        const userById = new Map(users.map((u) => [u.id, u]));
        const comptes = [];
        for (const c of creds) {
          const u = userById.get(c.userId);
          if (!u) continue;
          const role = c.role ?? 'member';
          const ligne = om.systeme.get(rightsState, 'settingsRights', u.id);
          comptes.push({
            userId: u.id, label: u.label ?? u.id, role,
            droits: droitsEffectifs(rightsState, { userId: u.id, role }), revision: ligne?.revision ?? 0, updatedAt: ligne?.at ?? null, by: ligne?.by ?? null,
          });
        }
        comptes.sort((a, b) => String(a.label).localeCompare(String(b.label), 'fr'));
        return { familles: TOUTES_LES_FAMILLES, niveaux: NIVEAUX_REGLAGES, comptes };
      },

      /** Donne à un compte ses droits sur chaque famille (`familles`, `expectedRevision`). Un administrateur règle tout. */
      async setDroits(ctx, userId, input) {
        const known = (await socle.store.directory()).some((u) => u.id === userId);
        if (!known) fail('NOT_FOUND', 'Utilisateur inconnu.', { userId });
        const familles = validerDroits(input?.familles);
        const by = authorOf(socle.stateOf, ctx);
        return om.command('setSettingsRights', null, input, (tx) => {
          const current = om.systeme.get(tx.draft, 'settingsRights', userId);
          const revision = current?.revision ?? 0;
          if (input?.expectedRevision !== revision) fail('STALE_VERSION', 'Ces droits ont été modifiés entre-temps.', { userId, expectedRevision: input?.expectedRevision, currentRevision: revision });
          // Pas de champ `userId` : la ligne reste dans la partition commune du site (REG_settings_rights).
          const droits = om.systeme.put(tx, 'settingsRights', { id: userId, membre: userId, familles, revision: revision + 1, at: tx.now, by });
          return { droits };
        }, { anonymous: true });
      },
      exportSettings: (ctx) => exportSettings(parameters, socle.stateOf(ctx), new Date().toISOString(), { droits: droitsDe(ctx) }),
      async importSettings(ctx, input) {
        const by = authorOf(socle.stateOf, ctx);
        const droits = droitsDe(ctx);
        return om.command('importSettings', null, input, (tx) => importSettings(om.systeme, parameters, tx, input, by, { droits }), { anonymous: true });
      },

      /** Points de restauration des réglages, du plus récent au plus ancien, avec ce que changerait chacun. */
      settingsSnapshots: (ctx) => ({ snapshots: snapshotList(parameters, socle.stateOf(ctx), ctx?.userId ?? null, { droits: droitsDe(ctx) }) }),

      async createSettingsSnapshot(ctx, input) {
        const by = authorOf(socle.stateOf, ctx);
        // Avec les préférences du profil : la commande lit sa partition (ses préférences y sont rangées).
        const profil = input?.avecPreferences && ctx?.userId ? ctx : null;
        return om.command('createSettingsSnapshot', profil, input, (tx) => ({ snapshot: { id: createSnapshot(om.systeme, parameters, tx, input, by).id } }), { anonymous: !profil });
      },

      async restoreSettingsSnapshot(ctx, id, input) {
        const by = authorOf(socle.stateOf, ctx);
        const droits = droitsDe(ctx);
        const pruneIds = staleAutoSnapshotIds(socle.stateOf(ctx));
        const profil = ctx?.userId ? ctx : null;
        return om.command('restoreSettingsSnapshot', profil, input, (tx) => restoreSnapshot(om.systeme, parameters, tx, id, by, { droits, pruneIds }), { anonymous: !profil });
      },

      async deleteSettingsSnapshot(ctx, id, input) {
        return om.command('deleteSettingsSnapshot', null, input, (tx) => { om.systeme.remove(tx, 'settingsSnapshot', id); return { deleted: id }; }, { anonymous: true });
      },

      /**
       * Calculs de base : tous les calculs du site, rangés par famille. Pour chacun : son nom technique, son libellé
       * (renommable), sa formule (modifiable), sa source, ses occurrences (pages qui l'affichent et calculs qui le
       * reprennent) et son évaluation sur la période avec ses données sources.
       */
      calculsDeBase(ctx, { periodKey } = {}) {
        const { period, chiffres, references } = chiffresDuSite(ctx, { periodKey });
        return { period, calculs: chiffres, functions: FORMULA_FUNCTIONS, references };
      },

      /**
       * Contrôle des écrans : pour chaque écran du site, les chiffres affichés tels quels, tirés du registre ou
       * calculés par l'écran, et les champs bruts qu'il montre. Tiré des sources du site à chaque lecture.
       */
      /** Carte des réglages : pour chaque page du site, les réglages qui la pilotent, et l'inverse (tirée des sources). */
      /**
       * Champs figés (socle/champs-figes.mjs) : pour chaque champ déclaré par un module, sa valeur chez chaque user,
       * sa révision et ses corrections passées. Lu par Réglages › Calculs › Champs saisis (administration seule).
       */
      async champsFiges() {
        const decls = champsFigesDe(socle);
        const collections = [...new Set(decls.map((d) => socle.registry.kind(d.kind).collection))];
        const [users, ...loaded] = await Promise.all([
          socle.store.directory(),
          ...collections.map((c) => socle.store.allOf(c)),
        ]);
        const pseudoState = {};
        collections.forEach((c, idx) => {
          pseudoState[c] = Object.fromEntries(loaded[idx].map((row) => [row.id, row]));
        });
        const parChamp = new Map(decls.map((d) => [d.champ, []]));
        for (const u of users) {
          const label = u.label ?? u.id;
          for (const d of decls) {
            const record = d.enregistrementDe(pseudoState, u.id, socle);
            if (record) parChamp.get(d.champ).push({ userId: u.id, label, ...vueDuChampFige(d, record) });
          }
        }
        return {
          champs: decls.map((d) => ({
            champ: d.champ, kind: d.kind, field: d.field, type: d.type,
            users: parChamp.get(d.champ).sort((a, b) => String(a.label).localeCompare(String(b.label), 'fr')),
          })),
        };
      },

      /**
       * Correction d'un champ figé par l'administration : `{ userId, valeur, motif, expectedRevision }`. La valeur passe
       * les mêmes contrôles qu'à la création ; l'objet garde la trace (ancienne et nouvelle valeur, motif, auteur).
       */
      async corrigerChampFige(ctx, champ, input = {}) {
        const decl = champFigeDe(socle, champ);
        if (!decl) fail('NOT_FOUND', 'Ce champ n’est pas un champ figé.', { champ });
        const userId = text('userId', input.userId, { required: true, max: 200 });
        if (!(await socle.store.directory()).some((u) => u.id === userId)) fail('NOT_FOUND', 'Utilisateur inconnu.', { userId });
        const motif = text('motif', input.motif, { required: true, max: 300 });
        const by = authorOf(socle.stateOf, ctx);
        const expected = expectedRevisionOf(input);
        return socle.store.within(userId, () => om.command('corrigerChampFige', { userId }, input, (tx) => {
          const record = decl.enregistrementDe(tx.draft, userId, socle);
          if (!record) fail('NOT_FOUND', 'Cet utilisateur n’a pas encore ce champ.', { champ, userId });
          om.checkRevision(record, expected);
          const nouvelle = decl.valider(input.valeur);
          if (record[decl.field] === nouvelle) { tx.unchanged = true; return { champ, userId, ...vueDuChampFige(decl, record) }; }
          decl.corriger(tx, record, patchDeCorrection(record, decl, nouvelle, { motif, by, at: tx.now }));
          return { champ, userId, ...vueDuChampFige(decl, record) };
        }));
      },

      ...createIntrospection(socle),

      /**
       * Regroupe en une seule lecture les réglages de démarrage du site (formats, apparence, CHUB, seuils, champs obligatoires, listes, noms, calculs, textes).
       * Des textes, il ne sert que ceux de l'interface ouverte : celle demandée, sinon celle de l'en-tête x-interface, sinon l'interface active.
       */
      async bootstrap(ctx, { interface: ouverte } = {}) {
        const state = socle.stateOf(ctx);
        const chub = await this.chubInterface(ctx);
        return {
          formats: formatsOf(parameters, state, ctx?.userId ?? null),
          apparence: apparenceOf(parameters, state, ctx?.userId ?? null),
          chub,
          seuils: seuilsOf(parameters, state),
          champsObligatoires: champsObligatoiresEnVigueur(parameters, state),
          listes: listesSystemeOf(parameters, state),
          nomsDesChiffres: this.metricLabels(ctx),
          calculs: { calculs: formulesDuSite(parameters, state) },
          textes: contenuDuSite(parameters, state, paquetDeTextes(ouverte ?? interfaceCourante() ?? chub.active)),
        };
      },

      /** Seuils et règles de décision pour tout le site (niveaux des jauges, météo, horizons). Lecture ouverte au site. */
      seuils: (ctx) => seuilsOf(parameters, socle.stateOf(ctx)),
      /** Les formulaires du site, leurs champs et ceux qui sont obligatoires (Réglages › Champs obligatoires). */
      champsObligatoires: (ctx) => champsObligatoiresOf(parameters, socle.stateOf(ctx), FORMULAIRES),
      /** Les textes du site : tout le contenu en vigueur ou, pour une interface, ce qui manque à qui a déjà reçu les textes d'autres (`deja`). */
      textes: (ctx, { interface: ouverte, deja } = {}) => contenuDuSite(parameters, socle.stateOf(ctx), paquetDeTextes(ouverte, deja)),
      rjsfTexte: (ctx) => ({ ...rjsfTexteOf(parameters, socle.stateOf(ctx)), textesDeLInterface: textesOf(parameters, socle.stateOf(ctx)), contenusDesInterfaces: contenusDesInterfaces(parameters, socle.stateOf(ctx)) }),
      vocabulaire: (ctx) => ({ ...vocabulaireOf(parameters, socle.stateOf(ctx)), textesDeLInterface: textesOf(parameters, socle.stateOf(ctx)) }),
      listesSysteme: (ctx) => listesSystemeOf(parameters, socle.stateOf(ctx)),
      /** Formules en vigueur des calculs du serveur, que le site évalue lui-même (saisies, lignes affichées). */
      calculsDuSite: (ctx) => ({ calculs: formulesDuSite(parameters, socle.stateOf(ctx)) }),

      /** Formats des chiffres pour tout le site (Réglage du site › Formats). Lecture ouverte : le site les lit au démarrage. */
      formats: (ctx) => formatsOf(parameters, socle.stateOf(ctx)),
      /** Formats lus par le site : ceux du profil connecté (ses préférences), sinon ceux du site. */
      formatsDuProfil: (ctx) => formatsOf(parameters, socle.stateOf(ctx), ctx?.userId ?? null),
      /** Apparence lue par le site (style de l'interface, page d'accueil) : celle du profil connecté, sinon celle du site. */
      apparence: (ctx) => apparenceOf(parameters, socle.stateOf(ctx), ctx?.userId ?? null),
      /** Interface active CHUB résolue en direct depuis la table SQL `M_interfaces` (défaut garanti : l'interface standard, ou la première application de la jambe). */
      async chubInterface(ctx) {
        const state = socle.stateOf(ctx);
        const live = await socle.store.readChubInterfaces().catch(() => null);
        const espaces = 'applications.activerEspacesAutonomes';
        return {
          ...chubInterfaceOf(parameters, state, {
            ...porteDEntree,
            rowsBase: live?.interfaces?.filter((r) => porteDEntree.interfaces.some((i) => i.id === Number(r.id))) ?? null,
            paramBase: live ? live.paramValue : undefined,
          }),
          exposerEspacesAutonomes: parameters.defs.has(espaces) ? Boolean(parameters.value(state, espaces)) : true,
        };
      },

      /** Préférences du profil : les paramètres de portée `profil`, avec la valeur du site et la sienne. */
      preferences(ctx) {
        const userId = profilDe(ctx);
        const state = socle.stateOf(ctx);
        return { preferences: parameters.parProfil().map((key) => vuePreference(parameters.effectivePourProfil(state, key, userId))) };
      },
      /** Règle (ou, avec `value: null`, rend au site) une préférence du profil connecté. */
      async setPreference(ctx, key, input) {
        const userId = profilDe(ctx);
        parameters.definition(key);
        return om.command('setProfileParameter', ctx, input, (tx) => ({
          preference: vuePreference(parameters.writeProfil(tx, userId, key, input?.value ?? null, { expectedRevision: parameterRevisionOf(input) })),
        }));
      },

      /** Journal des préférences du profil connecté : chaque changement, le plus récent d'abord (sa partition seule). */
      journalDesPreferences(ctx) {
        const userId = profilDe(ctx);
        const state = socle.stateOf(ctx);
        const entries = parameters.journalDuProfil(state, userId).map((e) => ({
          ...e, valueLabel: libelleDeChoix(e.key, e.value), previousLabel: libelleDeChoix(e.key, e.previous),
        }));
        return { entries, total: entries.length };
      },
      /** Remet les préférences du profil connecté dans l'état où elles étaient juste après un moment du journal. */
      async restaurerPreferences(ctx, input) {
        const userId = profilDe(ctx);
        return om.command('restoreProfileParameters', ctx, input, (tx) => ({ restored: parameters.restaurerProfil(tx, userId, input?.at) }));
      },

      /**
       * Nom affiché de chaque chiffre, pour toutes les pages du site (renommable dans Réglages › Calculs de base) :
       * métriques du moteur, calculs du serveur, et champs du dictionnaire (clé `champ.<champ>`).
       */
      metricLabels(ctx) {
        const state = socle.stateOf(ctx);
        return Object.fromEntries([
          ...[...metrics.metrics.keys()].map((k) => [k, metrics.labelOf(state, k)]),
          ...calculsDeclares().map((d) => [d.key, parameters.value(state, CALCUL_LABEL_PREFIX + d.key)]),
          ...Object.keys(CHAMPS).map((c) => ['champ.' + c, parameters.value(state, CHAMP_LABEL_PREFIX + c)]),
          ...[...nomsDesSaisies].filter(([, p]) => parameters.defs.has(p)).map(([cle, p]) => [cle, parameters.value(state, p)]),
        ]);
      },

      metricCatalog(ctx) {
        const state = socle.stateOf(ctx);
        return {
          metrics: [...metrics.metrics.keys()].map((k) => metricRow(state, k)),
          references: metrics.catalog(),
          functions: FORMULA_FUNCTIONS,
        };
      },

      metric: (ctx, key) => {
        if (!metrics.metrics.has(key)) fail('NOT_FOUND', 'Métrique inconnue.', { key });
        return metricRow(socle.stateOf(ctx), key);
      },

      /** Aperçu sans enregistrement : la formule proposée est évaluée sur les données du user. */
      previewMetric(ctx, key, input) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        const formula = input?.formula;
        // Calcul du serveur : l'aperçu se fait sur son exemple (il est calculé ligne à ligne, sans période).
        if (estCalculServeur(key)) return { current: exempleDe(key), preview: exempleDe(key, formula) };
        metrics.validateFormula(key, formula, state);
        const mctx = metricContext(state, userId, { periodKey: input?.periodKey });
        return {
          current: metrics.evaluate(mctx, key),
          preview: metrics.evaluate({ ...mctx, memo: new Map() }, key, { formulaOverride: formula }),
        };
      },

      /** Les dernières écritures, la plus récente d'abord : autant que demandé, sinon la longueur réglée. */
      journal(ctx, limit = null) {
        const state = socle.stateOf(ctx);
        return state.journal.slice(-(limit ?? parameters.value(state, 'om.limiteJournalAdministration'))).reverse();
      },

      errors: () => om.recentErrors,

      /** Le travail de la nuit : sauvegardes vérifiées, contrôles d'intégrité, nuits manquées (Réglages › État du site). */
      nuits: () => etatDesNuits(),
    };
  },

  routes(socle) {
    const s = socle.modules.administration;
    return [
      ['GET', '/api/admin/modules', () => s.modules()],
      // La page de configuration d'un module, et ce que chaque application attend de lui.
      ['GET', '/api/admin/modules/:moduleId', ({ ctx, params }) => s.moduleDetail(ctx, params.moduleId)],
      ['PUT', '/api/admin/modules/:moduleId/apps/:appId/parameters/:key', ({ ctx, params, body }) => s.setAppParameter(ctx, params.moduleId, params.appId, params.key, body)],
      ['POST', '/api/admin/modules/:moduleId/apps/:appId/parameters/:key/reset', ({ ctx, params, body }) => s.resetAppParameter(ctx, params.moduleId, params.appId, params.key, body)],
      ['GET', '/api/admin/parameters', ({ ctx }) => s.parameters(ctx)],
      ['GET', '/api/admin/parameters/:key', ({ ctx, params }) => s.parameter(ctx, params.key)],
      ['PUT', '/api/admin/parameters/:key', ({ ctx, params, body }) => s.setParameter(params.key, body, ctx)],
      ['POST', '/api/admin/parameters/:key/reset', ({ ctx, params, body }) => s.resetParameter(params.key, body, ctx)],
      ['GET', '/api/reglages/mes-droits', ({ ctx }) => s.mesDroits(ctx)],
      ['GET', '/api/admin/reglages/droits', () => s.droitsDesComptes()],
      ['PUT', '/api/admin/reglages/droits/:userId', ({ ctx, params, body }) => s.setDroits(ctx, params.userId, body)],
      ['GET', '/api/admin/reglages/journal', ({ ctx, query }) => {
        const rawLimit = query.get('limit');
        const parsedLimit = rawLimit === null || rawLimit === '' ? 200 : Number(rawLimit);
        const limit = Number.isNaN(parsedLimit) ? 200 : Math.min(5000, Math.max(1, Math.trunc(parsedLimit)));
        const parsedOffset = Number(query.get('offset'));
        const offset = Number.isFinite(parsedOffset) ? Math.max(0, Math.trunc(parsedOffset)) : 0;
        return s.settingsJournal(ctx, { limit, offset });
      }],
      ['GET', '/api/admin/reglages/export', ({ ctx }) => s.exportSettings(ctx)],
      ['POST', '/api/admin/reglages/import', ({ ctx, body }) => s.importSettings(ctx, body)],
      ['GET', '/api/admin/reglages/points', ({ ctx }) => s.settingsSnapshots(ctx)],
      ['POST', '/api/admin/reglages/points', ({ ctx, body }) => s.createSettingsSnapshot(ctx, body)],
      ['POST', '/api/admin/reglages/points/:id/restore', ({ ctx, params, body }) => s.restoreSettingsSnapshot(ctx, params.id, body)],
      ['POST', '/api/admin/reglages/points/:id/delete', ({ ctx, params, body }) => s.deleteSettingsSnapshot(ctx, params.id, body)],
      ['GET', '/api/admin/calculs-de-base', ({ ctx, query }) => s.calculsDeBase(ctx, { periodKey: query.get('period') || undefined })],
      ['GET', '/api/admin/controle-ecrans', ({ ctx }) => s.controleEcrans(ctx)],
      ['GET', '/api/admin/reglages/saisies', ({ ctx }) => s.champsSaisis(ctx)],
      // Champs figés : réservés à l'administration (aucune famille de réglages ne les ouvre à un autre compte).
      ['GET', '/api/admin/champs-figes', () => s.champsFiges()],
      ['POST', '/api/admin/champs-figes/:champ/corriger', ({ ctx, params, body }) => s.corrigerChampFige(ctx, params.champ, body)],
      ['GET', '/api/admin/reglages/sources', () => s.sourcesDuContenu()],
      ['GET', '/api/admin/reglages/carte', () => s.carteDesReglages()],
      ['GET', '/api/admin/formats', ({ ctx }) => s.formats(ctx)],
      // Bootstrap consolidé de démarrage du site (REV-07 : remplace 7 GET bloquants par 1 seul aller-retour).
      ['GET', '/api/reglages/bootstrap', ({ ctx, query }) => s.bootstrap(ctx, { interface: query.get('interface') || undefined })],
      // Lecture du site (tout profil connecté) : les seuils servent à colorer les jauges de toutes les pages.
      ['GET', '/api/reglages/seuils', ({ ctx }) => s.seuils(ctx)],
      // Lecture du site : un formulaire annonce les champs que le CHUB exigera.
      ['GET', '/api/reglages/champs-obligatoires', ({ ctx }) => s.champsObligatoires(ctx)],
      ['GET', '/api/reglages/vocabulaire', ({ ctx }) => s.vocabulaire(ctx)],
      ['GET', '/api/reglages/textes', ({ ctx, query }) => s.textes(ctx, { interface: query.get('interface') || undefined, deja: query.get('deja')?.split(',') })],
      ['GET', '/api/reglages/rjsf-texte', ({ ctx }) => s.rjsfTexte(ctx)],
      ['GET', '/api/reglages/listes', ({ ctx }) => s.listesSysteme(ctx)],
      ['GET', '/api/reglages/calculs', ({ ctx }) => s.calculsDuSite(ctx)],
      // Formats et noms des chiffres : lus au démarrage du site par tout profil connecté (pas seulement l'administration).
      ['GET', '/api/reglages/formats', ({ ctx }) => s.formatsDuProfil(ctx)],
      ['GET', '/api/reglages/apparence', ({ ctx }) => s.apparence(ctx)],
      // Interface active CHUB : résolue côté back-office pour la page d'accueil neutre (défaut : mon-projet-de-vie).
      ['GET', '/api/chub/interface', ({ ctx }) => s.chubInterface(ctx)],
      // Préférences du profil connecté (Mon compte) : ouvertes à tout profil, chacun ne règle que les siennes.
      ['GET', '/api/reglages/preferences', ({ ctx }) => s.preferences(ctx)],
      ['GET', '/api/reglages/preferences/journal', ({ ctx }) => s.journalDesPreferences(ctx)],
      ['POST', '/api/reglages/preferences/restaurer', ({ ctx, body }) => s.restaurerPreferences(ctx, body)],
      ['PUT', '/api/reglages/preferences/:key', ({ ctx, params, body }) => s.setPreference(ctx, params.key, body)],
      ['GET', '/api/reglages/noms-des-chiffres', ({ ctx }) => s.metricLabels(ctx)],
      ['GET', '/api/admin/metric-labels', ({ ctx }) => s.metricLabels(ctx)],
      ['GET', '/api/admin/metrics', ({ ctx }) => s.metricCatalog(ctx)],
      ['GET', '/api/admin/metrics/:key', ({ ctx, params }) => s.metric(ctx, params.key)],
      ['POST', '/api/admin/metrics/:key/preview', ({ ctx, params, body }) => s.previewMetric(ctx, params.key, body)],
      ['GET', '/api/admin/journal', ({ ctx, query }) => s.journal(ctx, Number(query.get('limit')) > 0 ? Math.min(Number(query.get('limit')), 2000) : null)],
      ['GET', '/api/admin/errors', () => s.errors()],
      ['GET', '/api/admin/nuits', () => s.nuits()],
    ];
  },
};
