// Codec normatif & vérificateur de la grammaire officielle des identifiants 2IAM (Front & Back · Modules N3 et N2).
//
// Format canonique strict :
//   <ESPACE:2><TRIGRAMME:3><SEQ_AUTO_DELIMITEE:2+><FIN:END|AND><ATTRIBUT?>
//
// Détail digit par digit :
//   - Digits 1–2  : Espace de nommage = type de module (`N3` ou `N2`) ;
//   - Digits 3–5  : Trigramme MAJUSCULE 3 lettres du module (ex. `BDG` pour Budget, `FRG` pour Forge) ;
//   - Digit 6+    : Entier de séquence auto-délimitant (min 2 chiffres) géré UNIQUEMENT par type d'objet
//                   (`N3` → table `EP_FID_seq_n3`, `N2` → table `EP_FID_seq_n2`, SANS retour à 0 entre trigrammes),
//                   où le DERNIER chiffre indique le nombre de chiffres de la valeur de séquence :
//                     • 0..9     (1 chiffre)  → 01, 11, 21, ..., 91
//                     • 10..99   (2 chiffres) → 102, 112, ..., 992
//                     • 100..999 (3 chiffres) → 1003, 1013, ..., 9993
//                     • 1000..   (4 chiffres) → 10004, ...
//   - Fin partie 1: `END` si l'identifiant s'arrête là ; `AND` s'il est complété par une 2ᵉ partie ;
//   - Partie 2    : obligatoire après `AND`, interdite après `END` ; correspond exactement à la valeur
//                   portée dans le code par l'attribut nommé `attribut`.

export const GRAMMAIRE_2IAM_VERSION = '1.0.0';

export const ESPACES_2IAM_VALIDES = Object.freeze(['N3', 'N2']);
export const TERMINAISONS_2IAM_VALIDES = Object.freeze(['END', 'AND']);

/**
 * Classification officielle des modules N2 (Roosevelt, 28/12/2026) :
 *   - `ligne_service`       : module N2 métier en lien 1:1 direct avec son application N3 ;
 *   - `transverse_commune`  : module N2 transverse servant plusieurs lignes de service d'UNE MÊME application N3 (à privilégier) ;
 *   - `transverse_plateforme` : module N2 transverse servant plusieurs applications N3 (à limiter au très structurant ou boîte à outils).
 */
export const CLASSIFICATIONS_N2 = Object.freeze({
  ligne_service: 'Ligne de Service N2 (1:1 avec son N3)',
  transverse_commune: 'Transverse Commune d’Application (à privilégier)',
  transverse_plateforme: 'Transverse Plateforme Multi-Apps (à limiter : structurant ou boîte à outils)',
});

/** Registre officiel des trigrammes 3 lettres des modules N3 et N2 de la plateforme Forecast. */
export const TRIGRAMMES_OFFICIELS_2IAM = Object.freeze([
  // --- Modules N3 (Applications) ---
  { espace: 'N3', trigramme: 'FRG', moduleId: 'forge', nom: 'Forge Forecast', jambe: 'jambe2', classification: 'application_n3', statut: 'actif', justification: 'Atelier interne de fabrication N3/N2 et pilote 2IAM V1.' },
  { espace: 'N3', trigramme: 'PRG', moduleId: 'programme', nom: 'Pilotage Programme & Exploitation', jambe: 'jambe2', classification: 'application_n3', statut: 'actif', justification: 'Poste de commandement du programme exploitation (Famille 0).' },
  { espace: 'N3', trigramme: 'EXP', moduleId: 'exp', nom: 'Suite Exploitation', jambe: 'jambe2', classification: 'application_n3', statut: 'actif', justification: 'Suite d’outils Maintenance, MCO et Supervision (Familles 1 à 3).' },
  { espace: 'N3', trigramme: 'MPV', moduleId: 'mon-projet-de-vie', nom: 'Mon projet de vie', jambe: 'jambe1', classification: 'application_n3', statut: 'gele_j1', justification: 'Application de démonstration Jambe 1 (gelée SHA-256).' },
  { espace: 'N3', trigramme: 'FAM', moduleId: 'famille', nom: 'Budget Famille', jambe: 'jambe1', classification: 'application_n3', statut: 'gele_j1', justification: 'Application de démonstration Jambe 1 (gelée SHA-256).' },
  { espace: 'N3', trigramme: 'FNR', moduleId: 'financer', nom: 'Financement (App N3)', jambe: 'jambe1', classification: 'application_n3', statut: 'gele_j1', justification: 'Application de démonstration Financement Jambe 1 (gelée SHA-256).' },

  // --- Modules N2 de Lignes de Service de Forge Forecast (1:1 avec FRG) ---
  { espace: 'N2', trigramme: 'FAP', moduleId: 'dev-fab-applications', nom: 'Fabrique Applications N3', jambe: 'jambe2', classification: 'ligne_service', appParente: 'forge', statut: 'actif', justification: 'Ligne de service #1 de Forge Forecast (cycle de vie N3, manuel & logs).' },
  { espace: 'N2', trigramme: 'FLG', moduleId: 'dev-fab-lignes-n2', nom: 'Fabrique Lignes N2 & Conformité', jambe: 'jambe2', classification: 'ligne_service', appParente: 'forge', statut: 'actif', justification: 'Ligne de service #2 de Forge Forecast (transverses perf, lignes 1:1, audit).' },
  { espace: 'N2', trigramme: 'FID', moduleId: 'dev-fab-2iam-ids', nom: 'Fabrique & Synchro IDs 2IAM', jambe: 'jambe2', classification: 'ligne_service', appParente: 'forge', statut: 'actif', justification: 'Ligne de service #3 de Forge Forecast (génération IDs base 0 → extraction JSON 1).' },
  { espace: 'N2', trigramme: 'FMI', moduleId: 'dev-fab-maj-code-ids', nom: 'Mise à jour Code depuis Base IDs 2IAM', jambe: 'jambe2', classification: 'ligne_service', appParente: 'forge', statut: 'actif', justification: 'Ligne de service #4 de Forge Forecast (réinit séquences N3/N2, MAJ du code depuis EP_FID_ids et pilotage cohérence).' },
  { espace: 'N2', trigramme: 'FCH', moduleId: 'dev-fab-chub', nom: 'Console Paramètres & Multi-Instances CHUB', jambe: 'jambe2', classification: 'ligne_service', appParente: 'forge', statut: 'actif', justification: 'Ligne de service #5 de Forge Forecast (inventaire Amont/Aval/Nom/Valeur CHUB + Dry-Run/Appliquer multi-instances).' },

  // --- Modules N2 Transverses Communs à une Application (à privilégier) ---
  { espace: 'N2', trigramme: 'INT', moduleId: 'dev-introspection', nom: 'Introspection Live Forge', jambe: 'jambe2', classification: 'transverse_commune', appParente: 'forge', statut: 'actif', justification: 'Transverse commune aux lignes de Forge (cache RAM N3/N2/transverses).' },
  { espace: 'N2', trigramme: 'GEN', moduleId: 'dev-generateur', nom: 'Générateur Dry-Run & Atomique Forge', jambe: 'jambe2', classification: 'transverse_commune', appParente: 'forge', statut: 'actif', justification: 'Transverse commune aux lignes de fabrication Forge (Dry-Run & écriture atomique).' },
  { espace: 'N2', trigramme: 'VCI', moduleId: 'dev-val-coherence-ids', nom: 'Validation Cohérence Base ↔ Code IDs 2IAM', jambe: 'jambe2', classification: 'transverse_commune', appParente: 'forge', statut: 'actif', justification: 'Transverse commune Forge : contrôle Base ↔ Code ↔ Pool JSON et continuité des séquences par espace seul (N3/N2).' },

  // --- Modules N2 de Lignes de Service Exploitation (Jambe 2) ---
  { espace: 'N2', trigramme: 'GOU', moduleId: 'ops-gouvernance', nom: 'Gouvernance Programme (N2)', jambe: 'jambe2', classification: 'ligne_service', appParente: 'programme', statut: 'actif', justification: 'Ligne de service Gouvernance (programmes, projets, Gantt, risques, livrables).' },
  { espace: 'N2', trigramme: 'TCK', moduleId: 'ops-tickets', nom: 'Tickets & Événements OPS (N2)', jambe: 'jambe2', classification: 'ligne_service', appParente: 'programme', statut: 'actif', justification: 'Ligne de service Tickets unifiés et bus OPS-EVENT.' },
  { espace: 'N2', trigramme: 'MCO', moduleId: 'ops-mco', nom: 'Ordonnanceur & Supervision MCO (N2)', jambe: 'jambe2', classification: 'ligne_service', appParente: 'programme', statut: 'actif', justification: 'Ligne de service Ordonnanceur cron PG 17 et exécutions MCO.' },

  // --- Modules N2 Transverses Plateforme Multi-Apps (limités au structurant ou boîte à outils) ---
  { espace: 'N2', trigramme: 'IAM', moduleId: 'ops-2iam', nom: 'Socle 2IAM Forecast (N2)', jambe: 'jambe2', classification: 'transverse_plateforme', statut: 'actif', justification: 'Structurant : pool JSON RAM + journal horodaté ACID multi-applications.' },
  { espace: 'N2', trigramme: 'SAV', moduleId: 'ops-savoir', nom: 'Savoir, KB, RBAC & Portail (N2)', jambe: 'jambe2', classification: 'transverse_plateforme', statut: 'actif', justification: 'Structurant : RBAC 5 rôles, KB plein-texte et pièces jointes partagés.' },
  { espace: 'N2', trigramme: 'ETA', moduleId: 'ops-etats-outils', nom: 'Pivot 360° États Outils (N2)', jambe: 'jambe2', classification: 'transverse_plateforme', statut: 'actif', justification: 'Structurant : zone d’échange centrale EP_OUT_tool_states entre familles.' },

  // --- Modules N2 Socle Historique (Jambe 1 & greffés Jambe 2) ---
  { espace: 'N2', trigramme: 'BDG', moduleId: 'budget', nom: 'Budget (N2)', jambe: 'partage', classification: 'ligne_service', statut: 'gele_j1', justification: 'Exemple de référence (Budget = BDG). Socle N2 historique.' },
  { espace: 'N2', trigramme: 'PAT', moduleId: 'patrimoine', nom: 'Patrimoine (N2)', jambe: 'partage', classification: 'ligne_service', statut: 'gele_j1', justification: 'Socle N2 historique Patrimoine.' },
  { espace: 'N2', trigramme: 'CYC', moduleId: 'cycle', nom: 'Cycle et Temps (N2)', jambe: 'partage', classification: 'transverse_plateforme', statut: 'gele_j1', justification: 'Boîte à outils technique temporelle.' },
  { espace: 'N2', trigramme: 'CAL', moduleId: 'calendar', nom: 'Calendrier (N2)', jambe: 'partage', classification: 'transverse_plateforme', statut: 'gele_j1', justification: 'Boîte à outils transverse d’échéances.' },
  { espace: 'N2', trigramme: 'NAV', moduleId: 'navigation', nom: 'Navigation (N2)', jambe: 'partage', classification: 'transverse_plateforme', statut: 'gele_j1', justification: 'Boîte à outils transverse de navigation.' },
  { espace: 'N2', trigramme: 'FIN', moduleId: 'financement', nom: 'Passerelle Financement (N2)', jambe: 'partage', classification: 'transverse_plateforme', statut: 'gele_j1', justification: 'Structurant : pont vers le moteur de Financement unique.' },
  { espace: 'N2', trigramme: 'APP', moduleId: 'applications', nom: 'Applications Autonomes (N2)', jambe: 'partage', classification: 'transverse_plateforme', statut: 'gele_j1', justification: 'Structurant : gestion des espaces autonomes.' },
]);

const TRIGRAMME_PAR_MODULE = new Map(TRIGRAMMES_OFFICIELS_2IAM.map((t) => [t.moduleId, t]));
const MODULE_PAR_CLE = new Map(TRIGRAMMES_OFFICIELS_2IAM.map((t) => [`${t.espace}:${t.trigramme}`, t]));

/** Résout le trigramme officiel d'un module N3/N2 ou en dérive un trigramme 3 lettres déterministe. */
export function resoudreTrigrammeModule(moduleId, espace = 'N2') {
  const existant = TRIGRAMME_PAR_MODULE.get(String(moduleId ?? '').trim().toLowerCase());
  if (existant) return existant.trigramme;
  const propre = String(moduleId ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const base = (propre.slice(0, 3) + 'XXX').slice(0, 3);
  if (!MODULE_PAR_CLE.has(`${espace}:${base}`)) return base;
  // Éviter toute collision avec un trigramme réservé en utilisant consonnes/suffixe
  for (let i = 0; i < 26; i += 1) {
    const cand = `${base.slice(0, 2)}${String.fromCharCode(65 + i)}`;
    if (!MODULE_PAR_CLE.has(`${espace}:${cand}`)) return cand;
  }
  return base;
}

/**
 * Encode un entier de séquence >= 0 selon la règle auto-délimitante :
 *   0 → "01", 1 → "11", ..., 9 → "91",
 *   10 → "102", 11 → "112", ..., 99 → "992",
 *   100 → "1003", ..., 999 → "9993",
 *   1000 → "10004", ...
 */
export function encoderSequence2iam(sequenceNum) {
  if (!Number.isInteger(sequenceNum) || sequenceNum < 0 || sequenceNum > 999999999) {
    throw new Error(`Séquence 2IAM invalide (${sequenceNum}) : entier attendu dans [0..999999999].`);
  }
  const brut = String(sequenceNum);
  return `${brut}${brut.length}`;
}

/**
 * Décode une chaîne de séquence auto-délimitante (ex. "01" → 0, "91" → 9, "102" → 10, "9993" → 999).
 * Retourne `null` si la chaîne viole la règle (ex. longueur incohérente avec le dernier digit).
 */
export function decoderSequence2iam(sequenceCode) {
  const s = String(sequenceCode ?? '');
  if (!/^\d{2,10}$/.test(s)) return null;
  const nbChiffres = Number(s[s.length - 1]);
  if (nbChiffres < 1 || nbChiffres > 9) return null;
  const partieValeur = s.slice(0, -1);
  if (partieValeur.length !== nbChiffres) return null;
  // Aucun zéro non significatif sauf pour le chiffre 0 lui-même ("01")
  if (nbChiffres > 1 && partieValeur.startsWith('0')) return null;
  return Number(partieValeur);
}

/** Normalise la 2ᵉ partie après `AND` (correspondant à la valeur de l'attribut `attribut` dans le code). */
export function normaliserAttribut2iam(attribut) {
  if (attribut === null || attribut === undefined || String(attribut).trim() === '') return null;
  const propre = String(attribut).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(propre)) {
    throw new Error(`Attribut 2IAM invalide ("${attribut}") : doit respecter ^[A-Z][A-Z0-9_]{1,63}$ après normalisation.`);
  }
  return propre;
}

/**
 * Construit un identifiant 2IAM canonique strictement conforme à la grammaire :
 *   - sans `attribut` → `<N3|N2><TRIGRAMME><SEQ_CODEE>END`
 *   - avec `attribut` → `<N3|N2><TRIGRAMME><SEQ_CODEE>AND<ATTRIBUT>`
 */
export function construireId2iam({ espace, trigramme, sequenceNum, attribut = null }) {
  const esp = String(espace ?? '').trim().toUpperCase();
  if (!ESPACES_2IAM_VALIDES.includes(esp)) {
    throw new Error(`Espace 2IAM invalide ("${espace}") : valeurs autorisées N3 ou N2.`);
  }
  const tri = String(trigramme ?? '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(tri)) {
    throw new Error(`Trigramme 2IAM invalide ("${trigramme}") : exactement 3 lettres majuscules attendues.`);
  }
  const seqCode = encoderSequence2iam(sequenceNum);
  const attr = normaliserAttribut2iam(attribut);
  const terminaison = attr ? 'AND' : 'END';
  const id2iam = attr ? `${esp}${tri}${seqCode}AND${attr}` : `${esp}${tri}${seqCode}END`;
  return {
    id2iam,
    espaceNommage: esp,
    trigramme: tri,
    sequenceNum,
    sequenceCode: seqCode,
    terminaison,
    attribut: attr,
  };
}

/** Parse et vérifie un identifiant 2IAM complet. Retourne `{ ok, erreurs, ...composants }`. */
export function analyserId2iam(id2iam) {
  const brut = String(id2iam ?? '').trim();
  const m = brut.match(/^(N[23])([A-Z]{3})(\d{2,10})(END|AND)([A-Z0-9_]*)$/);
  if (!m) {
    return {
      ok: false,
      id2iam: brut,
      erreurs: [`Format 2IAM invalide ("${brut}") : attendu <N3|N2><TRIGRAMME:3><SEQ><END|AND[ATTRIBUT]>.`],
    };
  }
  const [, espaceNommage, trigramme, sequenceCode, terminaison, reste] = m;
  const erreurs = [];
  const sequenceNum = decoderSequence2iam(sequenceCode);
  if (sequenceNum === null) {
    erreurs.push(`Séquence auto-délimitante invalide ("${sequenceCode}") : le dernier chiffre doit égaler le nombre de chiffres de la séquence (ex. 01..91, 102..992, 1003..9993).`);
  }
  if (terminaison === 'END' && reste.length > 0) {
    erreurs.push(`Un identifiant terminé par END ne peut comporter aucune suite (reçu "${reste}").`);
  }
  if (terminaison === 'AND' && !/^[A-Z][A-Z0-9_]{1,63}$/.test(reste)) {
    erreurs.push(`Un identifiant avec AND doit être suivi d'un nom d'attribut valide ^[A-Z][A-Z0-9_]{1,63}$ (reçu "${reste}").`);
  }
  return {
    ok: erreurs.length === 0,
    id2iam: brut,
    espaceNommage,
    trigramme,
    sequenceNum,
    sequenceCode,
    terminaison,
    attribut: terminaison === 'AND' ? reste : null,
    erreurs,
  };
}
