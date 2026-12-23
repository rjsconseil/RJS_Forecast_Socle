import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { LifeCycle } from '../../../platform/connexion';

export function cycleReadingText(reading: LifeCycle['reading']) {
  switch (reading) {
    case 'closed':
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-cloturee-consultation'), compact: 'Clôturée', net: texteDuSite('libelle.bpm.life-cycle-summary.solde-realise'), expected: texteDuSite('libelle.bpm.life-cycle-summary.resultat-cloture'), expectedNote: texteDuSite('libelle.bpm.life-cycle-summary.capitalise-dans-le-patrimoine') };
    case 'ended':
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-terminee-a-cloturer'), compact: 'À clôturer', net: texteDuSite('libelle.bpm.life-cycle-summary.solde-realise'), expected: texteDuSite('libelle.bpm.life-cycle-summary.solde-prevu-a-la-cloture'), expectedNote: 'Résultat à capitaliser' };
    default:
      return { status: texteDuSite('libelle.bpm.life-cycle-summary.periode-actuelle'), compact: 'Actuelle', net: 'Solde à ce jour', expected: texteDuSite('libelle.bpm.life-cycle-summary.solde-prevu-a-la-cloture'), expectedNote: texteDuSite('libelle.bpm.life-cycle-summary.si-tout-le-prevu-se-realise') };
  }
}
