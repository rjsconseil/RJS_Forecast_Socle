import type { SuiteStates } from '../suite-cadre';
import type { KbArticleCategory, KbArticleStatus, KbSpaceStatus, KbSpaceTone } from './tampon/connaissance.types';

/** Les états et catégories de Connaissance Forecast, traduits une seule fois pour toute l'application. */
export const CONNAISSANCE_ETATS = {
  espace: {
    actif: { key: 'libelle.connaissance.etat.espace.actif', tone: 'ok' },
    archive: { key: 'libelle.connaissance.etat.espace.archive', tone: 'neutral' },
  } satisfies SuiteStates<KbSpaceStatus>,

  article: {
    brouillon: { key: 'libelle.navigation.navigation-settings.brouillon', tone: 'warn' },
    publie: { key: 'libelle.connaissance.etat.article.publie', tone: 'ok' },
    archive: { key: 'libelle.connaissance.etat.article.archive', tone: 'neutral' },
  } satisfies SuiteStates<KbArticleStatus>,

  categorie: {
    incident_resolu: { key: 'libelle.connaissance.cat.incident-resolu', tone: 'danger' },
    runbook: { key: 'libelle.connaissance.cat.runbook', tone: 'ok' },
    architecture: { key: 'libelle.connaissance.cat.architecture', tone: 'accent' },
    procedure: { key: 'libelle.connaissance.cat.procedure', tone: 'info' },
    postmortem: { key: 'libelle.connaissance.cat.postmortem', tone: 'warn' },
  } satisfies SuiteStates<KbArticleCategory>,

  teinte: {
    projets: { key: 'libelle.connaissance.teinte.projets', tone: 'accent' },
    quotidien: { key: 'libelle.connaissance.teinte.quotidien', tone: 'ok' },
    cycles: { key: 'libelle.connaissance.teinte.cycles', tone: 'danger' },
    patrimoine: { key: 'libelle.connaissance.teinte.patrimoine', tone: 'warn' },
  } satisfies SuiteStates<KbSpaceTone>,
} as const;
