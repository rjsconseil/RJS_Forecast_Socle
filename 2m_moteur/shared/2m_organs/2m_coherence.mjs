// 2M10 — COHÉRENCE (Partie II · Gouvernance) : contrôle d'intégrité du schéma, audit unifié étage 6 (`2M_EXT_6_audit_coherence`)
// et projection serveur O(1) consolidée en lecture 2-RTT (`2M_EXT_6_projection_o1`).
export const _2M_COHERENCE = Object.freeze({
  code: '2M10',
  id: 'coherence',
  part: 'protocole2iam',
  label: { en: 'Coherence, Audit & O(1) Projection', fr: 'Cohérence, Audit & Projection O(1)' },
  purpose: {
    en: 'Verifies SQL schema integrity, runs stage-6 unified protocol coherence audit and exposes consolidated O(1) projection.',
    fr: 'Vérifie l’intégrité SQL du schéma, exécute l’audit unifié de cohérence étage 6 et expose la projection consolidée O(1).',
  },
  requires: ['registry', 'storage', 'mapping', 'reconciliation', 'cartographie', 'protocole'],
  pistons: [
    '2M_EXT_6_audit_coherence',
    '2M_EXT_6_projection_o1',
  ],
  readings: {
    projectionO1: { piston: '2M_EXT_6_projection_o1', position: 5, onDemand: true },
  },
  levers: {
    '2M_EXT_L_checkIntegrity': {
      method: 'GET',
      path: '/coherence/integrity',
      label: { en: 'Check schema integrity', fr: 'Contrôler l’intégrité du schéma' },
    },
    '2M_EXT_L_auditerCoherence': {
      method: 'GET',
      path: '/coherence/projets/:idProjet/audit',
      label: { en: 'Run stage-6 unified protocol coherence audit', fr: 'Exécuter l’audit unifié de cohérence protocole (étage 6)' },
    },
    '2M_EXT_L_lireProjectionO1': {
      method: 'GET',
      path: '/coherence/projets/:idProjet/projection-o1',
      label: { en: 'Read consolidated O(1) projection (2-RTT stage 6)', fr: 'Lire la projection consolidée O(1) (2-RTT étage 6)' },
    },
  },
});
