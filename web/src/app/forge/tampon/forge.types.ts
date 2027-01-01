import type { Rjs2iamActionResult } from '../../suite-cadre';

export type PerfTier = 'leger' | 'modere' | 'lourd';

export interface TransverseN2Item {
  readonly id: string;
  readonly label: string;
  readonly jambe: string;
  readonly perfTier: PerfTier;
  readonly perfScore: number;
  readonly latencyImpactMs: number;
  readonly resourceFlags: readonly string[];
  readonly perfWarning: string;
  readonly actifDansMoteur?: boolean;
}

export interface LigneServiceItem {
  readonly code: string;
  readonly nom: string;
  readonly description: string;
  readonly moduleN2: string;
  readonly transverses: readonly string[];
  readonly impactPerf?: {
    readonly niveauGlobal: PerfTier;
    readonly scoreTotal: number;
    readonly nombreTransverses: number;
  };
}

export interface ForgeApplicationItem {
  readonly code: string;
  readonly nom: string;
  readonly description: string;
  readonly jambe: 'jambe1' | 'jambe2';
  readonly gelee: boolean;
  readonly inscritePlateforme: boolean;
  readonly gereParForge: boolean;
  readonly basePath: string;
  readonly groupe: string;
  readonly dependsOnLive: readonly string[];
  readonly lignesService: readonly LigneServiceItem[];
  readonly nombreLignes: number;
  readonly sourceStockage: string;
}

export interface ConformiteRapport {
  readonly code: string;
  readonly nom: string;
  readonly jambe: string;
  readonly conforme: boolean;
  readonly nombreLignes: number;
  readonly violations: readonly string[];
  readonly avertissements: readonly string[];
}

export interface ConformiteGlobale {
  readonly conformeGlobal: boolean;
  readonly applicationsAuditees: number;
  readonly totalViolations: number;
  readonly totalAvertissements: number;
  readonly rapports: readonly ConformiteRapport[];
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface Manuel2iamElement {
  readonly seqCode?: number | null;
  readonly uiId: string;
  readonly ecranUiId: string;
  readonly ecranSeqCode?: number | null;
  readonly role: 'navigation' | 'action' | 'field';
  readonly kind: 'ui_navigation' | 'back_action' | 'ui_field';
  readonly libelle: string;
  readonly description: string;
  readonly targetUiId: string;
  readonly targetSeqCode?: number | null;
  readonly route?: string;
  readonly backendActionId?: string;
  readonly backendSeqCode?: number | null;
  readonly chubDemande?: string;
}

export interface Manuel2iamEcran {
  readonly seqCode?: number | null;
  readonly uiId: string;
  readonly route: string;
  readonly titre: string;
  readonly description: string;
}

export interface Manuel2iamParcours {
  readonly id: string;
  readonly titre: string;
  readonly objectif: string;
  readonly etapes: readonly { readonly ordre: number; readonly seqCode?: number | null; readonly uiId: string; readonly explication: string }[];
}

export interface Manuel2iamDocument {
  readonly schema: string;
  readonly version: string;
  readonly appCode: string;
  readonly appLabel: string;
  readonly namespace: string;
  readonly jambe: string;
  readonly description: string;
  readonly parcours: readonly Manuel2iamParcours[];
  readonly ecrans: readonly Manuel2iamEcran[];
  readonly elements: readonly Manuel2iamElement[];
}

export interface Manuel2iamResponse {
  readonly source: string;
  readonly appCode: string;
  readonly cheminRelatif: string;
  readonly validation: {
    readonly ok: boolean;
    readonly erreurs: readonly string[];
    readonly totalEcrans: number;
    readonly totalElements: number;
    readonly totalParcours: number;
  };
  readonly manuel: Manuel2iamDocument;
}

export interface Log2iamEntry {
  readonly id: string;
  readonly runId: string;
  readonly appCode: string;
  readonly triggerUiId: string | null;
  readonly backendActionId: string;
  readonly chubDemande: string;
  readonly targetUiId: string | null;
  readonly actorType: string;
  readonly actorId: string | null;
  readonly status: 'en_cours' | 'ok' | 'warning' | 'refused' | 'error';
  readonly resultCode: string;
  readonly summary: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly durationMs: number;
  readonly stepsJson?: readonly { readonly etape: string; readonly statut: string; readonly detail: string }[];
}

export interface ForgeVueGlobale {
  readonly captureLe: string;
  readonly sourceCache: string;
  readonly applications: readonly ForgeApplicationItem[];
  readonly transverses: readonly TransverseN2Item[];
  readonly conformite: ConformiteGlobale;
  readonly manuel2iam: {
    readonly appCode: string;
    readonly source: string;
    readonly validation: {
      readonly ok: boolean;
      readonly totalEcrans: number;
      readonly totalElements: number;
      readonly totalParcours: number;
    };
  };
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeSpecPayload {
  readonly code: string;
  readonly nom: string;
  readonly description: string;
  readonly jambe: 'jambe2' | 'jambe1';
  readonly groupe?: string;
  readonly genererCode?: boolean;
  readonly mode?: 'creer' | 'modifier';
  readonly lignesService: readonly {
    readonly code: string;
    readonly nom: string;
    readonly description: string;
    readonly moduleN2: string;
    readonly transverses: readonly string[];
  }[];
  readonly _2iam?: {
    readonly triggerUiId: string;
    readonly targetUiId: string;
    readonly actorType?: 'humain' | 'ia' | 'systeme';
  };
}

/** Un fichier que la Forge écrit : ce qu'il contient, et s'il est nouveau. */
export interface ForgeFichier {
  readonly cheminRelatif: string;
  readonly nature: 'manifeste-lignes-service' | 'manuel-registre-2iam' | 'module-n2-ligne-service' | 'application-n3';
  readonly action: 'creer' | 'modifier';
}

export interface ForgeDryRunResult {
  readonly ok: boolean;
  readonly mode: string;
  readonly erreurs: readonly string[];
  readonly avertissements: readonly string[];
  readonly fichiersPrevus: readonly ForgeFichier[];
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeWriteResult {
  readonly ok: boolean;
  readonly mode: string;
  readonly avertissements: readonly string[];
  readonly fichiersEcrits: readonly ForgeFichier[];
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeId2iamRow {
  readonly id: string;
  readonly seqCode?: number | null;
  readonly id2iam: string;
  readonly espaceNommage: 'N3' | 'N2';
  readonly trigramme: string;
  readonly sequenceNum: number;
  readonly sequenceCode: string;
  readonly terminaison: 'END' | 'AND';
  readonly attribut: string | null;
  readonly appCode: string;
  readonly moduleId: string;
  readonly couche: 'front' | 'back';
  readonly categorie: string;
  readonly libelle: string;
  readonly fichierCode: string;
  readonly elementCode: string;
  readonly statutId: 'actif' | 'deprecie' | 'desactive';
  readonly synchroniseJson: boolean;
  readonly etatSyncBit: 0 | 1;
}

export interface ForgeIdsListResponse {
  readonly total: number;
  readonly enAttenteSync: number;
  readonly synchronises: number;
  readonly poolJsonCharge: boolean;
  readonly poolJsonTotal: number;
  readonly items: readonly ForgeId2iamRow[];
}

export interface ForgeIdsSyncResponse {
  readonly ok: boolean;
  readonly totalEnBase: number;
  readonly nouveauxSynchronises: number;
  readonly dejaSynchronises: number;
  readonly fichiersMisAJour: readonly string[];
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeCoherenceIdsResponse {
  readonly ok: boolean;
  readonly conforme: boolean;
  readonly totalBase: number;
  readonly totalCode: number;
  readonly totalAnomalies: number;
  readonly sequenceParEspaceUniquement: boolean;
  readonly resume: string;
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeMajCodeIdsResponse {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly totalIdsBase: number;
  readonly totalFichiersModifies: number;
  readonly totalRemplacements: number;
  readonly coherence?: ForgeCoherenceIdsResponse | null;
  readonly _2iamResult?: Rjs2iamActionResult;
}

export type ChubModeTopologie = 'bi-jambe' | 'jambe2-seule' | 'jambe1-seule' | 'federe';
export type ChubModeLivraison = 'demo' | 'nue';
export type ChubOrigineParametre = 'json' | 'env' | 'bdd';
export type ChubStrategieCellule = 'chaude' | 'tiede' | 'reveil_demande';

export interface ChubCelluleConfig {
  readonly cellId: string;
  readonly capaciteCible: 1000 | 10000 | 100000;
  readonly strategie: ChubStrategieCellule;
  readonly port: number;
  readonly pgUrlEnv: string;
}

export interface ChubParametreRow {
  readonly id: string;
  readonly categorie: string;
  readonly origine: ChubOrigineParametre;
  readonly modifiableUi: boolean;
  readonly masqueSecret: boolean;
  readonly amont: string;
  readonly aval: string;
  readonly nom: string;
  readonly valeur: string;
  readonly valeursPossibles: string;
  readonly description: string;
}

export interface ChubTopologieConfig {
  readonly schema: string;
  readonly versionPlateforme: string;
  readonly mode: ChubModeTopologie;
  readonly facade: {
    readonly host: string;
    readonly portSite: number;
    readonly portDevDispatcheur: number;
  };
  readonly jambe1: {
    readonly actif: boolean;
    readonly nom: string;
    readonly host: string;
    readonly port: number;
    readonly url: string;
    readonly schema: string;
    readonly modeLivraison: ChubModeLivraison;
    readonly chubId: string;
  };
  readonly jambe2: {
    readonly actif: boolean;
    readonly nom: string;
    readonly host: string;
    readonly port: number;
    readonly url: string;
    readonly schemaProgram: string;
    readonly schemaOperations: string;
    readonly pgUrlEnv: string;
    readonly chubId: string;
    readonly ordonnanceurMcoActif: boolean;
  };
  readonly financement: {
    readonly schema: string;
    readonly partage: boolean;
    readonly symetrique: boolean;
    readonly prefixeJambe2: string;
  };
  readonly sso: {
    readonly actif: boolean;
    readonly sourceIdentite: string;
    readonly projectionZeroSecret: boolean;
    readonly ttlSyncSecondes: number;
  };
  readonly routageChub: {
    readonly enteteCible: string;
    readonly prefixesDemandesJambe2: readonly string[];
    readonly prefixesRoutesJambe2: readonly string[];
    readonly jambeParDefaut: string;
  };
  readonly multiInstances: {
    readonly actif: boolean;
    readonly jambe1NbInstances: number;
    readonly jambe2NbInstances: number;
    readonly cellules: readonly ChubCelluleConfig[];
  };
}

export interface ChubModificationDiff {
  readonly champ: string;
  readonly avant: string;
  readonly apres: string;
}

export interface ForgeChubParametresResponse {
  readonly id2iamService: string;
  readonly sourceFichier: string;
  readonly topologie: ChubTopologieConfig;
  readonly modesPossibles: readonly ChubModeTopologie[];
  readonly modesLivraisonPossibles: readonly ChubModeLivraison[];
  readonly capacitesCellulesPossibles: readonly (1000 | 10000 | 100000)[];
  readonly strategiesCellulesPossibles: readonly ChubStrategieCellule[];
  readonly synthese: {
    readonly modeActif: ChubModeTopologie;
    readonly biChubActif: boolean;
    readonly multiInstancesActif: boolean;
    readonly jambe1NbInstances: number;
    readonly jambe2NbInstances: number;
    readonly nbCellules: number;
    readonly nbInstancesTotal: number;
    readonly totalParametres: number;
    readonly totalFiltres: number;
    readonly totalModifiables: number;
    readonly totalMasques: number;
    readonly totalRegParamsTotal: number;
  };
  readonly facettes: {
    readonly categories: readonly string[];
    readonly origines: readonly ChubOrigineParametre[];
    readonly amonts: readonly string[];
    readonly avals: readonly string[];
  };
  readonly parametres: readonly ChubParametreRow[];
}

export interface ForgeChubConfigPayload {
  readonly mode: ChubModeTopologie;
  readonly multiInstancesActif: boolean;
  readonly jambe1NbInstances: number;
  readonly jambe2NbInstances: number;
  readonly modeLivraison: ChubModeLivraison;
  readonly enteteCible: string;
  readonly ordonnanceurMcoActif: boolean;
  readonly cellules: readonly ChubCelluleConfig[];
  readonly _2iam?: {
    readonly triggerUiId: string;
    readonly targetUiId: string;
    readonly actorType?: 'humain' | 'ia' | 'systeme';
  };
}

export interface ForgeChubDryRunResponse {
  readonly ok: boolean;
  readonly dryRun: true;
  readonly erreurs: readonly string[];
  readonly avertissements: readonly string[];
  readonly modifications: readonly ChubModificationDiff[];
  readonly nbInstancesTotal: number;
  readonly topologieProposee: ChubTopologieConfig;
  readonly _2iamResult?: Rjs2iamActionResult;
}

export interface ForgeChubApplyResponse {
  readonly ok: boolean;
  readonly dryRun: false;
  readonly fichierEcrit: string;
  readonly modifications: readonly ChubModificationDiff[];
  readonly avertissements: readonly string[];
  readonly nbInstancesTotal: number;
  readonly topologie: ChubTopologieConfig;
  readonly _2iamResult?: Rjs2iamActionResult;
}
