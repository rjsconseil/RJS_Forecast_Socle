import { Injectable, computed, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../../platform/tampon';
import { ExpAcces } from './exp.acces';
import type {
  ExpBackupRow,
  ExpCheckRow,
  ExpCheckType,
  ExpCompatCheckRow,
  ExpCompatResult,
  ExpDeploymentRow,
  ExpIncStatsRow,
  ExpIncidentRow,
  ExpIncidentStatus,
  ExpInstallPlan,
  ExpInstallationRow,
  ExpInstanceRow,
  ExpManifestRow,
  ExpMatriceFlotteRow,
  ExpMcoEtatData,
  ExpPackageRow,
  ExpPostmortemExport,
  ExpReleaseRow,
  ExpRitualRow,
  ExpRunbookRow,
  ExpSecretRotationRow,
  ExpSyntheseData,
  ExpUninstallPlan,
} from './exp.types';

/**
 * Zone Tampon réactive (Signals) partagée par le cadre `ExpCadrePage` et les 4 vues `/exploitation/*`.
 * Zéro calcul métier en TypeScript : tous les agrégats proviennent des procédures SQL `PROC_EXP_*`.
 */
@Injectable()
export class ExpStore {
  private readonly acces = inject(ExpAcces);

  readonly syntheseData = signal<ExpSyntheseData | null>(null);
  readonly selectedInstanceId = signal<string | null>(null);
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

  readonly chargement = signal(false);
  readonly actionEnCours = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly initialise = computed(() => Boolean(this.syntheseData()?.initialise));
  readonly instanceId = computed(() => this.selectedInstanceId() ?? this.syntheseData()?.instanceId ?? null);
  readonly syntheseCourante = computed(() => this.syntheseData()?.synthese ?? null);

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
      const data = await this.acces.lireSynthese(this.selectedInstanceId());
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
    await Promise.all([
      this.chargerInstallation(),
      this.chargerMco(),
      this.chargerIncidents(),
      this.chargerDistribution(),
    ]);
  }

  async chargerInstallation(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [m, d, c] = await Promise.all([
        this.acces.listerManifestes(iid),
        this.acces.listerDeploiements(iid),
        this.acces.listerControles(iid),
      ]);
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
      this.runbooks.set(rbs.items);
      this.incidents.set(tcks.items);
      this.incStats.set(tcks.stats);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  // --- Mutations EXP_C_ ---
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

  // --- Mutations EXP_I_ ---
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

  // --- Mutations EXP_M_ ---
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

  // --- Mutations EXP_INC_ ---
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
    const res = await this.executer(() => this.acces.avancerEtape(id, rev, input));
    if (res) await Promise.all([this.chargerIncidents(), this.chargerSynthese()]);
    return res?.incident ?? null;
  }

  async cloturerIncident(
    id: string,
    rev: number,
    input: { status?: ExpIncidentStatus; postmortem?: string },
  ): Promise<ExpIncidentRow | null> {
    const res = await this.executer(() => this.acces.cloturerTicket(id, rev, input));
    if (res) await Promise.all([this.chargerIncidents(), this.chargerSynthese()]);
    return res?.incident ?? null;
  }

  async exporterPostmortem(id: string): Promise<ExpPostmortemExport | null> {
    return this.executer(() => this.acces.exporterPostmortem(id));
  }

  // --- EXP_D_ : Catalogue & Distribution N3 (EXP-P3 / Lot D) ---
  async chargerDistribution(): Promise<void> {
    const iid = this.instanceId();
    try {
      const [cat, mat] = await Promise.all([
        this.acces.lireCatalogueDistrib({ instanceId: iid }),
        this.acces.lireMatriceFlotteDistrib(),
      ]);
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
}
