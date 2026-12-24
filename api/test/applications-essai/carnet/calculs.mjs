import { declarerCalcul } from '../../../src/moteur/m_reglages/m_calculs.mjs';

declarerCalcul({
  key: 'carnet.resteACharge', famille: 'Carnet de santé', label: 'Reste à charge', champs: ['resteAChargeCents'], description: 'Coût de la visite moins ce qui est remboursé.',
  entrees: { cout: { label: 'Coût', exemple: 60 }, rembourse: { label: 'Remboursé', exemple: 42 } }, formule: 'max(0, cout - rembourse)',
});
