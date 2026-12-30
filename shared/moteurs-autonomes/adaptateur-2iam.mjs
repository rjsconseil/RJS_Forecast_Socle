// Adaptateur mince du Moteur Autonome 2IAM (`2m_moteur/`) sur le Pivot générique (`rjs-moteur-autonome-v1`).
// 100 % agnostique de la Jambe 1 et de la Jambe 2 :
//   - Aucune dépendance à `"public"`, `"Program"` ni `"Operations"` (SSOT unique PostgreSQL 17 `"2IAM"`) ;
//   - Passe exclusivement par le relais autorisé `pont-moteur-2iam.mjs` (Règle 8 CI `controle:moteur2iam` intacte) ;
//   - Sert les 8 demandes autonomes `CHUB.2IAM.*` (6 Moteur v2.0 + 2 lectures RAM `< 1 ms` Manuel & Pool IDs) ;
//   - En mode `CHUB.2IAM.PROTOCOLE.EXECUTER`, propage le cookie HMAC de l'utilisateur vers la passerelle amont
//     (`gatewayUrl`) pour piloter indifféremment Jambe 1 (BPM), Jambe 2 (Forge) ou une app hors-Forecast.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import {
  FORECAST_PROJET_BPM,
  FORECAST_PROJET_FORGE,
  creerClientChubAmontHttp,
  creerTransportAmontChub,
  executerDansContexteHttp2iam,
  monterMoteur2iamForecast,
} from '../../api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import {
  lireManuel2iamFichier,
  lirePoolIdsJson,
  listerManuels2iamFichiers,
} from '../../api/src/modules/exploitation/ops-2iam/registre-json.mjs';
import { construireResultat2iam, validerManuel2iam } from '../produit/forge-contrats.mjs';
import { MoteurAutonomeError } from './contrat-pivot.mjs';

export const DEMANDES_AUTONOMES_2IAM = Object.freeze({
  'CHUB.2IAM.PROJECTION.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.SITEMAP.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.ECRANS.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.COUVERTURE_ISO.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.COHERENCE.AUDITER': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.PROTOCOLE.EXECUTER': Object.freeze({ effet: 'mutation', maxHops: 1 }),
  'CHUB.2IAM.MANUEL.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.MANUELS.LISTER': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.IDS.POOL.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.REGISTRE.VALIDER': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.LOGS.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.LOGS.DETAIL': Object.freeze({ effet: 'lecture' }),
  'CHUB.2IAM.LOGS.STATS': Object.freeze({ effet: 'lecture' }),
});

function resoudreIdProjet(entree, defaut) {
  return String(entree?.idProjet ?? defaut ?? FORECAST_PROJET_FORGE).trim();
}

function construireContratAmontControle(det, cap) {
  const props = det?.proprietes_effectives ?? det?.proprietes_element ?? {};
  return {
    clePivot: props.clePivot ?? null,
    contratAmont: (cap || props.chubDemande)
      ? {
        cibleAmont: cap?.cible_amont ?? props.chubDemande ?? null,
        methode: cap?.methode ?? props.methodeHttp ?? 'POST',
        routeChub: props.routeChub ?? null,
        requeteModele: props.requeteModele ?? cap?.requete_json ?? {},
        schemaEntree: props.schemaEntree ?? {},
        reglesMetier: props.reglesMetier ?? [],
        erreursPossibles: props.erreursPossibles ?? [],
        isoVerifie: Boolean(cap?.iso_verifie),
      }
      : null,
  };
}

/** Descripteur canonique du Moteur Autonome 2IAM pour le Pivot HTTP générique. */
export const DESCRIPTEUR_MOTEUR_2IAM = Object.freeze({
  id: '2iam',
  moteurId: 'moteur-2iam',
  nom: 'Moteur Autonome 2IAM (Protocole & Cartographie 3D · Hors-Jambe)',
  version: '2.0.0',
  schemaDefaut: '2IAM',
  portDefaut: 3430,
  domaine: 'moteur-2iam',
  demandes: DEMANDES_AUTONOMES_2IAM,

  async monter({ pool = null, pgUrl = null, schema = '2IAM', getGatewayUrl, config = {} }) {
    let poolProprietaire = false;
    let poolEffectif = pool;
    if (!poolEffectif) {
      const urlSql = pgUrl || process.env.SOCLE_PG_URL_2IAM || process.env.SOCLE_PG_URL_EXP || process.env.SOCLE_PG_URL;
      if (!urlSql) {
        throw new MoteurAutonomeError(
          'SERVICE_UNAVAILABLE',
          'Moteur Autonome 2IAM : aucune connexion PostgreSQL configurée (SOCLE_PG_URL_2IAM ou SOCLE_PG_URL).',
          { status: 503 },
        );
      }
      const maxPool = Math.max(4, Number(process.env.SOCLE_PG_POOL_2IAM) || 16);
      poolEffectif = new pg.Pool({ connectionString: urlSql, max: maxPool, options: '-c search_path=' });
      poolProprietaire = true;
    }

    const resoudreUrlPasserelle = () => {
      const u = typeof getGatewayUrl === 'function' ? getGatewayUrl() : null;
      return u || process.env.SOCLE_BI_CHUB_URL || 'http://127.0.0.1:3400';
    };

    // Transport amont dynamique mis en cache par URL de passerelle (réutilise l'Agent keepAlive TCP entre requêtes).
    let transportCacheUrl = null;
    let transportCacheFn = null;
    const transportAmont = (demande, ctx) => {
      const urlCourante = resoudreUrlPasserelle();
      if (urlCourante !== transportCacheUrl || !transportCacheFn) {
        const chubClient = creerClientChubAmontHttp({ gatewayUrl: urlCourante });
        transportCacheFn = creerTransportAmontChub({ chubClient });
        transportCacheUrl = urlCourante;
      }
      return transportCacheFn(demande, ctx);
    };

    const pont = monterMoteur2iamForecast({
      pool: poolEffectif,
      schema: schema || '2IAM',
      transportAmont,
    });
    const idProjetDefaut = config?.idProjetDefaut || FORECAST_PROJET_FORGE;

    return {
      version: pont.version,
      schema: pont.schema,
      pont,
      pool: poolEffectif,

      async verifierSante() {
        const integrite = await pont.engine.coherence.checkIntegrity();
        const anomalies = Array.isArray(integrite.anomalies) ? integrite.anomalies.length : 0;
        return {
          ok: Boolean(integrite.ok && anomalies === 0),
          anomalies,
          gatewayUrl: resoudreUrlPasserelle(),
          agnostiqueJambe: true,
        };
      },

      async executerDemande(demande, entree = {}, ctx = {}) {
        const idProjet = resoudreIdProjet(entree, idProjetDefaut);
        const ctx2m = {
          actorId: ctx.userId || 'moteur-2iam',
          userId: ctx.userId || null,
          scopeId: idProjet,
          ...(ctx.http?.cookie ? { cookie: ctx.http.cookie } : {}),
          ...(ctx.http?.authorization ? { authorization: ctx.http.authorization } : {}),
          hop: ctx.http?.hop ?? 0,
        };

        switch (demande) {
          case 'CHUB.2IAM.PROJECTION.LIRE': {
            const projection = await pont.engine.coherence.lireProjectionO1(ctx2m, idProjet);
            return {
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                versionMoteur: pont.version,
                idProjet,
                ...projection,
              },
            };
          }

          case 'CHUB.2IAM.SITEMAP.LIRE': {
            const { sitemap } = await pont.engine.cartographie.exporterSitemap(ctx2m, idProjet);
            let plusCourtChemin = null;
            if (entree.depart && entree.arrivee) {
              plusCourtChemin = await pont.engine.cartographie.trouverChemin(ctx2m, idProjet, {
                depart: String(entree.depart).trim(),
                arrivee: String(entree.arrivee).trim(),
              });
            }
            return {
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                idProjet,
                sitemap,
                ...(plusCourtChemin ? { plusCourtChemin } : {}),
              },
            };
          }

          case 'CHUB.2IAM.ECRANS.LIRE': {
            const codeEcran = entree.codeEcran ? String(entree.codeEcran).trim() : null;
            if (codeEcran) {
              const inclureRendu = entree.inclureRendu === '1' || entree.inclureRendu === 'true' || entree.inclureRendu === true;
              const [rendu, elementsProjet, capturesEcran] = await Promise.all([
                pont.engine.cartographie.exporterEcranAnnote(ctx2m, idProjet, codeEcran),
                pont.engine.mapping.listerElementsComplets(ctx2m, idProjet),
                pont.engine.protocole.listerCaptures(ctx2m, idProjet, { ecran: codeEcran }),
              ]);
              const elParId = new Map((elementsProjet ?? []).map((e) => [e.id_2iam, e]));
              const capParId = new Map((capturesEcran ?? []).map((c) => [c.id_2iam, c]));
              const controlesEnrichis = (rendu.descriptor?.controles ?? []).map((ctrl) => ({
                ...ctrl,
                ...construireContratAmontControle(elParId.get(ctrl.id2iam), capParId.get(ctrl.id2iam)),
              }));
              return {
                donnees: {
                  source: 'moteur-2iam-autonome',
                  schema: pont.schema,
                  idProjet,
                  codeEcran,
                  descriptor: { ...rendu.descriptor, controles: controlesEnrichis },
                  ...(inclureRendu ? { markdown: rendu.markdown, svg: rendu.svg } : {}),
                },
              };
            }
            const ecrans = await pont.engine.cartographie.listerEcransAnnotes(ctx2m, idProjet);
            return {
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                idProjet,
                totalEcrans: ecrans.length,
                ecrans,
              },
            };
          }

          case 'CHUB.2IAM.COUVERTURE_ISO.LIRE': {
            const couverture = await pont.engine.protocole.mesurerCouvertureIso(ctx2m, idProjet);
            return {
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                idProjet,
                ...couverture,
              },
            };
          }

          case 'CHUB.2IAM.COHERENCE.AUDITER': {
            const [audit, integrite] = await Promise.all([
              pont.engine.coherence.auditerCoherence(ctx2m, idProjet),
              pont.engine.coherence.checkIntegrity(),
            ]);
            return {
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                idProjet,
                ok: Boolean(audit.ok && integrite.ok),
                parfait: Boolean(audit.parfait && integrite.ok),
                audit,
                integrite: {
                  ok: Boolean(integrite.ok),
                  totalAnomalies: Array.isArray(integrite.anomalies) ? integrite.anomalies.length : 0,
                  anomalies: integrite.anomalies ?? [],
                },
              },
            };
          }

          case 'CHUB.2IAM.PROTOCOLE.EXECUTER': {
            const estParcours = Array.isArray(entree.etapes) && entree.etapes.length > 0;
            if (!estParcours && (entree.cible === undefined || entree.cible === null || String(entree.cible).trim() === '')) {
              throw new MoteurAutonomeError(
                'VALIDATION_ERROR',
                'cible (seqCode ou id2iam) ou etapes[] est obligatoire pour CHUB.2IAM.PROTOCOLE.EXECUTER.',
                { status: 400 },
              );
            }
            const departDefaut = idProjet === FORECAST_PROJET_BPM ? 'mpv-quotidien' : 'forge-catalogue';
            const depart = entree.depart ? String(entree.depart).trim() : departDefaut;
            const autoNaviguer = entree.autoNaviguer !== false;
            const payload = (entree.payload && typeof entree.payload === 'object') ? entree.payload : {};

            const startedAt = new Date().toISOString();
            const t0 = performance.now();
            const runId = `2iam_${randomUUID().slice(0, 12)}`;

            // Propager le contexte HTTP entrant dans `pont-moteur-2iam.mjs` (AsyncLocalStorage) pour le transport amont.
            const resultat = await executerDansContexteHttp2iam(
              {
                cookie: ctx.http?.cookie ?? null,
                authorization: ctx.http?.authorization ?? null,
                userId: ctx.userId ?? null,
                hop: ctx.http?.hop ?? 0,
              },
              () => (estParcours
                ? pont.engine.protocole.executerParcours(ctx2m, idProjet, {
                  depart,
                  etapes: entree.etapes,
                  ecransDejaVisites: Array.isArray(entree.ecransDejaVisites) ? entree.ecransDejaVisites : [],
                })
                : pont.engine.protocole.executerInteraction(ctx2m, idProjet, {
                  cible: entree.cible,
                  depart,
                  autoNaviguer,
                  payload,
                  ecransDejaVisites: Array.isArray(entree.ecransDejaVisites) ? entree.ecransDejaVisites : [],
                })),
            );

            const finishedAt = new Date().toISOString();
            const durationMs = Math.max(0, Math.round(performance.now() - t0));
            const okExec = Boolean(resultat?.ok);
            const _2iamResult = construireResultat2iam({
              triggerUiId: resultat?.id2iam ?? null,
              triggerSeq: resultat?.seqCode ?? null,
              targetUiId: null,
              targetSeq: null,
              backendActionId: resultat?.cibleAmont ?? 'CHUB.2IAM.PROTOCOLE.EXECUTER',
              backendSeq: null,
              chubDemande: 'CHUB.2IAM.PROTOCOLE.EXECUTER',
              runId,
              status: okExec ? 'ok' : 'refused',
              resultCode: okExec ? '2IAM_PROTOCOL_EXECUTED' : '2IAM_PROTOCOL_FAILED',
              summary: estParcours
                ? `Parcours 2IAM à la volée (${resultat.nbEtapesExecutees ?? 0}/${entree.etapes.length} étape(s)).`
                : `Interaction 2IAM "${resultat.id2iam ?? entree.cible}" exécutée en amont CHUB (HTTP ${resultat.statutSortie ?? 200}).`,
              startedAt,
              finishedAt,
              durationMs,
            });

            return {
              ecritureEffective: true,
              donnees: {
                source: 'moteur-2iam-autonome',
                schema: pont.schema,
                idProjet,
                gatewayUrl: resoudreUrlPasserelle(),
                modeExecution: estParcours ? 'parcours' : 'unitaire',
                resultat,
                resultCode: _2iamResult.resultCode,
                summary: _2iamResult.summary,
                _2iamResult,
              },
            };
          }

          case 'CHUB.2IAM.MANUEL.LIRE': {
            const appCode = String(entree.appCode ?? 'forge').trim() || 'forge';
            const manuel = lireManuel2iamFichier(appCode);
            if (!manuel) {
              throw new MoteurAutonomeError('NOT_FOUND', `Manuel 2IAM introuvable pour l’application « ${appCode} ».`, { status: 404 });
            }
            const validation = validerManuel2iam(manuel);
            return {
              donnees: {
                source: 'moteur-2iam-autonome-ram',
                appCode,
                manuel,
                validation,
                applicationsDisponibles: listerManuels2iamFichiers(),
              },
            };
          }

          case 'CHUB.2IAM.MANUELS.LISTER': {
            return {
              donnees: {
                source: 'moteur-2iam-autonome-ram',
                items: listerManuels2iamFichiers(),
              },
            };
          }

          case 'CHUB.2IAM.REGISTRE.VALIDER': {
            if (entree?.manuel && typeof entree.manuel === 'object') {
              return {
                donnees: {
                  source: 'moteur-2iam-autonome-payload',
                  ...validerManuel2iam(entree.manuel),
                },
              };
            }
            const appCode = String(entree.appCode ?? 'forge').trim().toLowerCase() || 'forge';
            const manuel = lireManuel2iamFichier(appCode);
            if (!manuel) {
              throw new MoteurAutonomeError('NOT_FOUND', `Manuel 2IAM introuvable pour l’application « ${appCode} ».`, { status: 404 });
            }
            return {
              donnees: {
                source: 'moteur-2iam-autonome-ram',
                appCode,
                ...validerManuel2iam(manuel),
              },
            };
          }

          case 'CHUB.2IAM.LOGS.LIRE': {
            const limite = Math.min(Math.max(Number.parseInt(String(entree.limite ?? entree.limit ?? '50'), 10) || 50, 1), 200);
            const items = await pont.engine.storage.readJournal(ctx2m, {
              scopeId: entree.idProjet ? String(entree.idProjet).trim() : null,
              action: entree.action ? String(entree.action).trim() : null,
              requestKey: entree.requestKey ? String(entree.requestKey).trim() : (entree.runId ? String(entree.runId).trim() : null),
              limit: limite,
            });
            return {
              donnees: {
                source: 'moteur-2iam-autonome-sql',
                schema: pont.schema,
                total: items.length,
                items,
              },
            };
          }

          case 'CHUB.2IAM.LOGS.DETAIL': {
            const cle = String(entree.runId ?? entree.requestKey ?? entree.id ?? '').trim();
            if (!cle) {
              throw new MoteurAutonomeError('VALIDATION_ERROR', 'runId, requestKey ou id est obligatoire pour CHUB.2IAM.LOGS.DETAIL.', { status: 400 });
            }
            const filtre = /^\d+$/.test(cle) ? { id: cle, limit: 1 } : { requestKey: cle, limit: 1 };
            const rows = await pont.engine.storage.readJournal(ctx2m, filtre);
            const item = rows[0] ?? null;
            if (!item) {
              throw new MoteurAutonomeError('NOT_FOUND', `Aucune trace 2IAM trouvée dans "${pont.schema}"."2M_journal" pour « ${cle} ».`, { status: 404 });
            }
            return {
              donnees: {
                source: 'moteur-2iam-autonome-sql',
                schema: pont.schema,
                item,
              },
            };
          }

          case 'CHUB.2IAM.LOGS.STATS': {
            const scopeId = entree.idProjet ? String(entree.idProjet).trim() : null;
            const parAction = await pont.engine.storage.statsJournal(ctx2m, { scopeId });
            const total = parAction.reduce((acc, r) => acc + r.total, 0);
            return {
              donnees: {
                source: 'moteur-2iam-autonome-sql',
                schema: pont.schema,
                total,
                parAction,
              },
            };
          }

          case 'CHUB.2IAM.IDS.POOL.LIRE': {
            const cle = String(entree.cle ?? 'registre-global').trim() || 'registre-global';
            const poolJson = lirePoolIdsJson(cle);
            if (!poolJson) {
              throw new MoteurAutonomeError('NOT_FOUND', `Pool JSON d’IDs 2IAM introuvable pour « ${cle} ».`, { status: 404 });
            }
            return {
              donnees: {
                source: 'moteur-2iam-autonome-ram',
                cle,
                ...poolJson,
              },
            };
          }

          default:
            throw new MoteurAutonomeError('NOT_FOUND', `Demande inconnue : ${demande}`, { status: 404 });
        }
      },

      async fermer() {
        if (poolProprietaire && poolEffectif) {
          await poolEffectif.end().catch(() => {});
        }
      },
    };
  },
});
