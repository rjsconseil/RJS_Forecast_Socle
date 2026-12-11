import type { BpmLifeManagement } from '../../bpm/contrat-interface/ecrans';
import { texteDuSite } from '../../core/textes';
import type { MpvEtapeCle } from '../mpv-types';

/** Un pont mène d'une étape à une autre avec le chiffre qui les relie. */
export interface MpvPont {
  /** L'étape visée (son nom et son icône dans le panneau). */
  vers: MpvEtapeCle;
  label: string;
  valueCents: number | null;
  note: string;
  /** Adresse sous /mon-projet-de-vie. */
  link: string;
  /** Lecture du chiffre : atteint, à surveiller ou neutre. */
  state: 'ok' | 'watch' | 'neutral';
}

const t = texteDuSite;

/**
 * Les deux ponts de chaque étape vers les autres. Ils lisent tous la même réponse (gestion du projet de vie) : aucun
 * chiffre n'est recalculé côté présentation.
 */
export function mpvPonts(etape: MpvEtapeCle, d: BpmLifeManagement): MpvPont[] {
  const flows = d.cycle.flows;
  const current = d.results.current;
  const periode = d.cycle.period?.label ?? t('libelle.mpv.ponts.le-cycle');
  const fromWealth = d.projects.projects.filter(p => p.fundingSource === 'patrimoine');
  const objectif = current?.targetCents;
  const epargne: MpvPont = {
    vers: 'patrimoine', label: t('libelle.mpv.ponts.epargne-du-cycle'), valueCents: current?.expectedCents ?? null,
    note: objectif === null || objectif === undefined ? t('libelle.mpv.ponts.objectif-a-fixer')
      : t(current!.meetsTarget ? 'libelle.mpv.ponts.objectif-tenu' : 'libelle.mpv.ponts.sous-l-objectif', { objectif }),
    link: 'objectif', state: current?.meetsTarget === null || current?.meetsTarget === undefined ? 'neutral' : current.meetsTarget ? 'ok' : 'watch',
  };
  const projetsDuCycle: MpvPont = {
    vers: 'projets', label: t('libelle.mpv.ponts.projets-payes-ce-cycle'), valueCents: flows?.projectsPaidCents ?? null,
    note: t('libelle.mpv.ponts.projets-finances', { nombre: d.projects.fundedCount }),
    link: 'projets', state: d.projects.deficitCount ? 'watch' : 'neutral',
  };
  if (etape === 'quotidien' || etape === 'preparer' || etape === 'vivre') return [projetsDuCycle, epargne];
  if (etape === 'projets') return [
    {
      vers: 'vivre', label: t('libelle.mpv.ponts.pris-sur-le-cycle'), valueCents: d.projects.periodPaidCents ?? flows?.projectsPaidCents ?? null,
      note: t('libelle.mpv.ponts.regle-en', { periode }), link: 'mouvements', state: 'neutral',
    },
    {
      vers: 'patrimoine', label: t('libelle.mpv.ponts.pris-sur-le-patrimoine'), valueCents: d.projects.paidFromWealthCents ?? 0,
      note: fromWealth.length ? t('libelle.mpv.ponts.projets-hors-cycle', { nombre: fromWealth.length }) : t('libelle.mpv.ponts.aucun-projet-hors-cycle'),
      link: 'patrimoine', state: 'neutral',
    },
  ];
  return [
    {
      vers: 'quotidien', label: t('libelle.mpv.ponts.solde-prevu-du-cycle'), valueCents: flows?.expectedCents ?? null,
      note: d.cycle.days ? t('libelle.mpv.ponts.jours-restants', { periode, nombre: d.cycle.days.left }) : periode,
      link: '', state: epargne.state,
    },
    {
      vers: 'projets', label: t('libelle.mpv.ponts.reste-sur-les-enveloppes'), valueCents: d.projects.remainingCents,
      note: t('libelle.mpv.ponts.projets-de-la-vie', { nombre: d.projects.projectCount }),
      link: 'projets', state: d.projects.deficitCount ? 'watch' : 'neutral',
    },
  ];
}
