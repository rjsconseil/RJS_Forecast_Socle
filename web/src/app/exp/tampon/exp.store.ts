import { Injectable, computed, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../../platform/tampon';
import type { SuiteToastNotice } from '../../suite-cadre';
import { ExpAcces } from './exp.acces';
import { ExpChoix } from './exp.choix';
import type {
  ExpAlertEscaladeResult,
  ExpAlertEvalRow,
  ExpAlertRow,
  ExpAlertStatus,
  ExpBackupRow,
  ExpBaselineRow,
  ExpBenchmarkRow,
  ExpCapacitySimResult,
  ExpCheckRow,
  ExpCheckType,
  ExpCompatCheckRow,
  ExpCompatResult,
  ExpConfigExport,
  ExpDeploymentRow,
  ExpIncStatsRow,
  ExpIncidentKbResult,
  ExpIncidentPreuveResult,
  ExpIncidentRow,
  ExpIncidentStatus,
  ExpInstallPlan,
  ExpInstallationRow,
  ExpInstanceRow,
  ExpManifestRow,
  ExpMatriceFlotteRow,
  ExpMcoEtatData,
  ExpMetricDefRow,
  ExpPackageRow,
  ExpPostmortemExport,
  ExpProbeRow,
  ExpReleaseRow,
  ExpReqIdResult,
  ExpRitualRow,
  ExpRunbookRow,
  ExpSecretRotationRow,
  ExpSeverity,
  ExpSloData,
  ExpSloParcData,
  ExpSnapshotRow,
  ExpSqlHealthData,
  ExpSyntheseData,
  ExpTopologieData,
  ExpUninstallPlan,
} from './exp.types';

/** Les lectures du tampon, par sujet : une famille ne demande que celles de ses enfants. */
export type ExpLecture = 'installation' | 'distribution' | 'mco' | 'incidents' | 'supervision' | 'disponibilite' | 'performances';
const TOUTES_LES_LECTURES: readonly ExpLecture[] = ['installation', 'distribution', 'mco', 'incidents', 'supervision', 'disponibilite', 'performances'];

/**
 * Zone Tampon réactive (Signals) du cadre d'une famille (Maintenance, MCO ou Supervision) et de ses vues.
 * Zéro calcul métier en TypeScript : tous les agrégats proviennent des procédures SQL `PROC_EP_*` / `FUNC_EP_*`.
 */
@Injectable()
export class ExpStore {
  private readonly acces = inject(ExpAcces);
  private readonly choix = inject(ExpChoix);
  /** Ce que `chargerTout` lit après la synthèse. */
  private lectures = TOUTES_LES_LECTURES;

  // P1 : Inventaire, Installation, MCO & Incidents
  readonly syntheseData = signal<ExpSyntheseData | null>(null);
  readonly selectedInstanceId = this.choix.instanceId;
  readonly instances = signal<ExpInstanceRow[]>([]);
  readonly manifestes = signal<ExpManifestRow[]>([]);
  readonly deploiements = signal<ExpDeploymentRow[]>([]);
  readonly controles = signal<ExpCheckRow[]>([]);
  readonly etatMco = signal<ExpMcoEtatData | null>(null);
  readonly sauvegardes = signal<ExpBackupRow[]>([]);
  readonly rituels = signal<ExpRitualRow[]>([]);
  readonly secrets = signal<ExpSecretRotationRow[]>([]);
  readonly runbooks = signal<ExpRunbookRow[]>([]);
  readonly incidents = signal<ExpIncidentRow[]>([]);
  readonly incStats = signal<ExpIncStatsRow | null>(null);
  readonly paquets = signal<ExpPackageRow[]>([]);
  readonly installationsDistrib = signal<ExpInstallationRow[]>([]);
  readonly compatChecks = signal<ExpCompatCheckRow[]>([]);
  readonly matriceFlotte = signal<ExpMatriceFlotteRow[]>([]);
  readonly dernierCompat = signal<ExpCompatResult | null>(null);
  readonly planInstallation = signal<ExpInstallPlan | null>(null);
  readonly planDesinstallation = signal<ExpUninstallPlan | null>(null);

  // P2 : Supervision, Alertes, Sondes synthétiques, SLO & Performances
  readonly catalogueMetriques = signal<ExpMetricDefRow[]>([]);
  readonly snapshots = signal<ExpSnapshotRow[]>([]);
  readonly alertes = signal<ExpAlertRow[]>([]);
  readonly evaluationsAlertes = signal<ExpAlertEvalRow[]>([]);
  readonly configExport = signal<ExpConfigExport | null>(null);
  readonly sondes = signal<ExpProbeRow[]>([]);
  readonly dernierLotSondes = signal<ExpProbeRow[]>([]);
  readonly sloData = signal<ExpSloData | null>(null);
  readonly baselines = signal<ExpBaselineRow[]>([]);
  readonly bancs = signal<ExpBenchmarkRow[]>([]);
  readonly sqlSante = signal<ExpSqlHealthData | null>(null);
  readonly reqIdResult = signal<ExpReqIdResult | null>(null);
  readonly capaciteResult = signal<ExpCapacitySimResult | null>(null);
  readonly topologie = signal<ExpTopologieData | null>(null);
  readonly sloParc = signal<ExpSloParcData | null>(null);
  readonly toast = signal<SuiteToastNotice | null>(null);
  readonly brouillonYamlCapacite = this.choix.brouillonYamlCapacite;

  readonly chargement = signal(false);
  readonly actionEnCours = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly initialise = computed(() => Boolean(this.syntheseData()?.initialise));
  readonly instanceId = computed(() => this.selectedInstanceId() ?? this.syntheseData()?.instanceId ?? null);
  readonly syntheseCourante = computed(() => this.syntheseData()?.synthese ?? null);
  readonly instanceCourante = computed(() => {
    const id = this.instanceId();
    return this.instances().find((i) => i.id === id) ?? null;
  });
  readonly alertesOuvertes = computed(() =>
    this.alertes().filter((a) => a.status === 'active' || a.status === 'acknowledged'),
  );
  readonly alertesCritiques = computed(() =>
    this.alertesOuvertes().filter((a) => a.severity === 'critical'),
  );
  readonly sloCourant = computed(() => this.sloData()?.slo ?? null);
  readonly regressionsCount = computed(() =>
    this.bancs().filter((b) => b.status === 'regression').length,
  );

  readonly applicationsAMettreAJour = computed(() => this.matriceFlotte().filter((m) => m.aMettreAJour).length);

  private async executer<T>(fn: () => Promise<T>): Promise<T | null> {
    this.erreur.set(null);
    this.actionEnCours.set(true);
    try {
      return await fn();
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async selectionnerInstance(id: string): Promise<void> {
    this.selectedInstanceId.set(id || null);
    await this.chargerTout();
  }

  async chargerSynthese(): Promise<void> {
    this.erreur.set(null);
    this.chargement.set(true);
    try {
      const demandee = this.selectedInstanceId();
      const data = await this.acces.lireSynthese(demandee);
      // Une autre instance a été choisie pendant la lecture : sa propre réponse arrive.
      if (demandee !== this.selectedInstanceId()) return;
      this.syntheseData.set(data);
      this.instances.set(data.instances);
      if (!this.selectedInstanceId() && data.instanceId) {
        this.selectedInstanceId.set(data.instanceId);
      }
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    } finally {
      this.chargement.set(false);
    }
  }

  async initialiserSuite(): Promise<boolean> {
    const res = await this.executer(() => this.acces.initialiser());
    if (!res) return false;
    this.selectedInstanceId.set(res.instanceId);
    await this.chargerTout();
    return true;
  }

  async chargerTout(): Promise<void> {
    await this.chargerSynthese();
    await Promise.all(this.lectures.map((lecture) => this.lire(lecture)));
  }

  /** Une famille s'ouvre : on lit la synthèse de l'instance, puis ce que ses enfants montrent. */
  async ouvrir(lectures: readonly ExpLecture[]): Promise<void> {
    this.lectures = lectures;
    await this.chargerTout();
  }

  private lire(lecture: ExpLecture): Promise<void> {
    switch (lecture) {
      case 'installation': return this.chargerInstallation();
      case 'distribution': return this.chargerDistribution();
      case 'mco': return this.chargerMco();
      case 'incidents': return this.chargerIncidents();
      case 'supervision': return this.chargerSupervision();
      case 'disponibilite': return this.chargerDisponibilite();
      case 'performances': return this.chargerPerformances();
    }
  }

  async chargerInstallation(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [m, d, c] = await Promise.all([
        this.acces.listerManifestes(iid),
        this.acces.listerDeploiements(iid),
        this.acces.listerControles(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.manifestes.set(m.items);
      this.deploiements.set(d.items);
      this.controles.set(c.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerMco(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [etat, bkp, rits, secs] = await Promise.all([
        this.acces.lireEtatMco(iid),
        this.acces.listerSauvegardes(iid),
        this.acces.listerRituels(iid),
        this.acces.listerSecrets(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.etatMco.set(etat);
      this.sauvegardes.set(bkp.items);
      this.rituels.set(rits.items);
      this.secrets.set(secs.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerIncidents(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [rbs, tcks] = await Promise.all([
        this.acces.listerRunbooks(),
        this.acces.listerTickets(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.runbooks.set(rbs.items);
      this.incidents.set(tcks.items);
      this.incStats.set(tcks.stats);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerSupervision(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [cat, snaps, als] = await Promise.all([
        this.acces.lireCatalogueMetriques(iid),
        this.acces.listerSnapshots(iid),
        this.acces.listerAlertes(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.catalogueMetriques.set(cat.items);
      this.snapshots.set(snaps.items);
      this.alertes.set(als.items);
      this.evaluationsAlertes.set(cat.evaluations);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerDisponibilite(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [slo, probes] = await Promise.all([
        this.acces.lireSlo(iid),
        this.acces.listerSondes(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.sloData.set(slo);
      this.sondes.set(probes.items);
      this.dernierLotSondes.set(probes.dernierLot);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerPerformances(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [bls, bcs, sql] = await Promise.all([
        this.acces.listerBaselines(),
        this.acces.listerBancs(iid),
        this.acces.lireSqlSante(iid),
      ]);
      if (iid !== this.instanceId()) return;
      this.baselines.set(bls.items);
      this.bancs.set(bcs.items);
      this.sqlSante.set(sql);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  // --- Mutations EP_EXP_ ---
  async creerInstance(input: Parameters<ExpAcces['creerInstance']>[0]): Promise<ExpInstanceRow | null> {
    const res = await this.executer(() => this.acces.creerInstance(input));
    if (res) await this.chargerTout();
    return res?.instance ?? null;
  }

  async modifierInstance(id: string, rev: number, patch: Parameters<ExpAcces['modifierInstance']>[2]): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierInstance(id, rev, patch));
    if (res) await this.chargerSynthese();
    return Boolean(res);
  }

  async enregistrerManifeste(input: Parameters<ExpAcces['enregistrerManifeste']>[0]): Promise<ExpManifestRow | null> {
    const res = await this.executer(() => this.acces.enregistrerManifeste(input));
    if (res) await Promise.all([this.chargerInstallation(), this.chargerSynthese()]);
    return res?.manifest ?? null;
  }

  async validerManifeste(id: string, rev: number, yamlContent?: string): Promise<ExpManifestRow | null> {
    const res = await this.executer(() => this.acces.validerManifeste(id, rev, yamlContent));
    if (res) await Promise.all([this.chargerInstallation(), this.chargerSynthese()]);
    return res?.manifest ?? null;
  }

  // --- Mutations EP_INS_ ---
  async enregistrerDeploiement(input: Parameters<ExpAcces['enregistrerDeploiement']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.enregistrerDeploiement(input));
    if (res) await Promise.all([this.chargerInstallation(), this.chargerSynthese()]);
    return Boolean(res);
  }

  async executerControleLocal(checkType: ExpCheckType = 'controle_local'): Promise<ExpCheckRow | null> {
    const res = await this.executer(() => this.acces.executerControleLocal(this.instanceId(), checkType));
    if (res) await Promise.all([this.chargerInstallation(), this.chargerSynthese()]);
    return res?.check ?? null;
  }

  // --- Mutations EP_MCO_ ---
  async synchroniserNuits(): Promise<number | null> {
    const res = await this.executer(() => this.acces.synchroniserNuits(this.instanceId()));
    if (res) await Promise.all([this.chargerMco(), this.chargerSynthese()]);
    return res ? res.importees : null;
  }

  async enregistrerSauvegarde(input: Parameters<ExpAcces['enregistrerSauvegarde']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.enregistrerSauvegarde(input));
    if (res) await Promise.all([this.chargerMco(), this.chargerSynthese()]);
    return Boolean(res);
  }

  async acquitterRituel(id: string, rev: number, note?: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.acquitterRituel(id, rev, note));
    if (res) await Promise.all([this.chargerMco(), this.chargerSynthese()]);
    return Boolean(res);
  }

  async noterRotationSecret(input: Parameters<ExpAcces['noterRotationSecret']>[0]): Promise<boolean> {
    const res = await this.executer(() => this.acces.noterRotationSecret(input));
    if (res) await Promise.all([this.chargerMco(), this.chargerSynthese()]);
    return Boolean(res);
  }

  // --- Mutations EP_INC_ ---
  async creerIncident(input: Parameters<ExpAcces['creerTicket']>[0]): Promise<ExpIncidentRow | null> {
    const res = await this.executer(() => this.acces.creerTicket(input));
    if (res) await Promise.all([this.chargerIncidents(), this.chargerSynthese()]);
    return res?.incident ?? null;
  }

  async avancerEtape(
    id: string,
    rev: number,
    input: { stepIndex?: number; label: string; note?: string },
  ): Promise<ExpIncidentRow | null> {
    const res = await this.executer(async () => {
      const r = await this.acces.avancerEtape(id, rev, input);
      await Promise.all([this.chargerIncidents(), this.chargerSynthese()]);
      return r;
    });
    return res?.incident ?? null;
  }

  async cloturerIncident(
    id: string,
    rev: number,
    input: { status?: ExpIncidentStatus; postmortem?: string },
  ): Promise<ExpIncidentRow | null> {
    const res = await this.executer(async () => {
      const r = await this.acces.cloturerTicket(id, rev, input);
      await Promise.all([this.chargerIncidents(), this.chargerSynthese()]);
      return r;
    });
    return res?.incident ?? null;
  }

  async exporterPostmortem(id: string): Promise<ExpPostmortemExport | null> {
    return this.executer(() => this.acces.exporterPostmortem(id));
  }

  // --- EP_DST_ : Catalogue & Distribution N3 (EXP-P3 / Lot D) ---
  async chargerDistribution(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [cat, mat] = await Promise.all([
        this.acces.lireCatalogueDistrib({ instanceId: iid }),
        this.acces.lireMatriceFlotteDistrib(),
      ]);
      if (iid !== this.instanceId()) return;
      this.paquets.set(cat.items);
      this.installationsDistrib.set(cat.installations);
      this.compatChecks.set(cat.compatChecks);
      this.matriceFlotte.set(mat.items);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async publierPaquet(input: Parameters<ExpAcces['publierPaquetDistrib']>[0]): Promise<ExpPackageRow | null> {
    const res = await this.executer(() => this.acces.publierPaquetDistrib(input));
    if (res) await this.chargerDistribution();
    return res?.paquet ?? null;
  }

  async enregistrerRelease(input: Parameters<ExpAcces['enregistrerReleaseDistrib']>[0]): Promise<ExpReleaseRow | null> {
    const res = await this.executer(() => this.acces.enregistrerReleaseDistrib(input));
    if (res) await this.chargerDistribution();
    return res?.release ?? null;
  }

  async verifierCompatibilite(instanceId: string, releaseId: string): Promise<ExpCompatResult | null> {
    const res = await this.executer(() => this.acces.verifierCompatibiliteDistrib({ instanceId, releaseId }));
    if (res) {
      this.dernierCompat.set(res);
      await this.chargerDistribution();
    }
    return res;
  }

  async planifierInstallation(input: Parameters<ExpAcces['planifierInstallationDistrib']>[0]): Promise<ExpInstallPlan | null> {
    const res = await this.executer(() => this.acces.planifierInstallationDistrib(input));
    if (res) {
      this.planInstallation.set(res);
      this.planDesinstallation.set(null);
    }
    return res;
  }

  async enregistrerInstallation(input: Parameters<ExpAcces['enregistrerInstallationDistrib']>[0]): Promise<ExpInstallationRow | null> {
    const res = await this.executer(() => this.acces.enregistrerInstallationDistrib(input));
    if (res) await this.chargerDistribution();
    return res?.installation ?? null;
  }

  async planifierDesinstallation(input: Parameters<ExpAcces['planifierDesinstallationDistrib']>[0]): Promise<ExpUninstallPlan | null> {
    const res = await this.executer(() => this.acces.planifierDesinstallationDistrib(input));
    if (res) {
      this.planDesinstallation.set(res);
      this.planInstallation.set(null);
    }
    return res;
  }

  // --- Mutations & Actions EP_SUP_ (Supervision & Disponibilité) ---
  async modifierSeuilsMetrique(
    id: string,
    rev: number,
    patch: Parameters<ExpAcces['modifierSeuilsMetrique']>[2],
  ): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierSeuilsMetrique(id, rev, patch));
    if (res) await this.chargerSupervision();
    return Boolean(res);
  }

  async capturerMetriques(overrides: Record<string, unknown> = {}): Promise<ExpSnapshotRow | null> {
    const res = await this.executer(() =>
      this.acces.capturerMetriques({ instanceId: this.instanceId(), ...overrides }),
    );
    if (res) await Promise.all([this.chargerSupervision(), this.chargerDisponibilite(), this.chargerPerformances()]);
    return res?.snapshot ?? null;
  }

  async acquitterAlerte(
    id: string,
    rev: number,
    status: ExpAlertStatus = 'acknowledged',
    linkedTicketId?: string | null,
  ): Promise<boolean> {
    const res = await this.executer(() =>
      this.acces.acquitterAlerte(id, rev, {
        status,
        ...(linkedTicketId !== undefined ? { linkedTicketId } : {}),
      }),
    );
    if (res) await this.chargerSupervision();
    return Boolean(res);
  }

  async exporterConfigMonitoring(): Promise<ExpConfigExport | null> {
    const res = await this.executer(() => this.acces.exporterConfigMonitoring(this.instanceId()));
    if (res) this.configExport.set(res);
    return res;
  }

  async executerSondes(options: { baseUrl?: string } = {}): Promise<boolean> {
    // De vraies sondes, toujours : une série simulée gonflerait la disponibilité mesurée.
    const inst = this.instanceCourante();
    const origin = typeof window !== 'undefined' && /^https?:\/\//.test(window.location?.origin ?? '') ? window.location.origin : undefined;
    const baseUrl = options.baseUrl ?? (inst?.isLocal && origin ? origin : (inst?.baseUrl || origin));
    const res = await this.executer(() =>
      this.acces.executerSondes({ instanceId: this.instanceId(), ...(baseUrl ? { baseUrl } : {}) }),
    );
    if (res) await this.chargerDisponibilite();
    return Boolean(res);
  }

  async modifierSlo(
    patch: { availabilityPctX100?: number; readP95Ms?: number; writeP95Ms?: number; maxNightAgeH?: number },
  ): Promise<boolean> {
    const rev = this.sloData()?.target?.revision;
    const res = await this.executer(() =>
      this.acces.modifierSlo({ instanceId: this.instanceId(), ...patch }, rev),
    );
    if (res) await this.chargerDisponibilite();
    return Boolean(res);
  }

  // --- Mutations & Actions EP_PRF_ (Performances, Baselines & Capacité) ---
  async modifierBaseline(
    id: string,
    rev: number,
    patch: Parameters<ExpAcces['modifierBaseline']>[2],
  ): Promise<boolean> {
    const res = await this.executer(() => this.acces.modifierBaseline(id, rev, patch));
    if (res) await this.chargerPerformances();
    return Boolean(res);
  }

  async importerBanc(input: Parameters<ExpAcces['importerBanc']>[0]): Promise<ExpBenchmarkRow | null> {
    const res = await this.executer(() =>
      this.acces.importerBanc({ ...input, instanceId: input.instanceId ?? this.instanceId() }),
    );
    if (res) await this.chargerPerformances();
    return res?.benchmark ?? null;
  }

  async rechercherReqId(reqId: string): Promise<ExpReqIdResult | null> {
    const res = await this.executer(() => this.acces.rechercherReqId(reqId, this.instanceId()));
    if (res) this.reqIdResult.set(res);
    return res;
  }

  async simulerCapacite(input: {
    users: number;
    opsTotal: number;
    replicas?: number | null;
  }): Promise<ExpCapacitySimResult | null> {
    const res = await this.executer(() => this.acces.simulerCapacite(input));
    if (res) this.capaciteResult.set(res);
    return res;
  }

  // --- V2 : Topologie, Clôture Secret, Passerelles KB/Preuve, Escalade Alerte, SLO Parc & Toast ---
  notifier(notice: SuiteToastNotice): void {
    this.toast.set(notice);
  }

  effacerToast(): void {
    this.toast.set(null);
  }

  definirBrouillonYamlCapacite(yaml: string | null): void {
    this.brouillonYamlCapacite.set(yaml);
  }

  async chargerTopologie(): Promise<void> {
    try {
      const data = await this.acces.lireTopologie();
      this.topologie.set(data);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerSloParc(): Promise<void> {
    try {
      const iid = this.instanceId();
      const data = await this.acces.lireSloParc(iid);
      if (iid !== this.instanceId()) return;
      this.sloParc.set(data);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async cloreRotationSecret(id: string, rev: number, notes?: string): Promise<boolean> {
    const res = await this.executer(() => this.acces.cloreRotationSecret(id, rev, notes));
    if (res) await Promise.all([this.chargerMco(), this.chargerSynthese()]);
    return Boolean(res);
  }

  async capitaliserIncidentEnKb(id: string, input: { title?: string; category?: string } = {}): Promise<ExpIncidentKbResult | null> {
    const res = await this.executer(() => this.acces.capitaliserIncidentEnKb(id, input));
    if (res) await this.chargerIncidents();
    return res;
  }

  async enregistrerPreuveProgramme(
    id: string,
    input: { deliverableCode?: string; summary?: string } = {},
  ): Promise<ExpIncidentPreuveResult | null> {
    const res = await this.executer(() => this.acces.enregistrerPreuveProgramme(id, input));
    if (res) await this.chargerIncidents();
    return res;
  }

  async escaladerAlerteEnIncident(
    id: string,
    input: { severity?: ExpSeverity; title?: string } = {},
  ): Promise<ExpAlertEscaladeResult | null> {
    const res = await this.executer(() => this.acces.escaladerAlerteEnIncident(id, input));
    if (res) await Promise.all([this.chargerSupervision(), this.chargerIncidents(), this.chargerSynthese()]);
    return res;
  }
}
