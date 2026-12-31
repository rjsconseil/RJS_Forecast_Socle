// Analyseur technique de relevés bancaires (CSV français/international et OFX 1.x / 2.x) + détection de doublons.
// Module purement technique de décodage de format (aucune dépendance externe, aucune mutation de base).
import { fail } from '../../../m_moteur/api/m_errors.mjs';
import { isCalendarDate } from '../../../m_moteur/api/m_validation.mjs';

export const IMPORT_MAX_LIGNES = 500;
const DEFAUT_POSTE_CHARGE = 'std:divers';
const DEFAUT_POSTE_REVENU = 'std:autresRevenus';

/** Normalise un texte pour la comparaison (minuscules, sans accents, espaces compacts). */
export function normaliserTexteImport(texte) {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Empreinte canonique de détection de doublons : `(date, direction, amountCents, libellé normalisé)`. */
export function empreinteOperation({ date, direction, amountCents, label }) {
  return `${date ?? ''}|${direction ?? ''}|${amountCents ?? 0}|${normaliserTexteImport(label)}`;
}

/** Détecte automatiquement le format du relevé (`ofx` ou `csv`), sauf forçage explicite. */
export function detecterFormatBancaire(contenu, formatForce = 'auto') {
  const brut = String(contenu ?? '').replace(/^\uFEFF/, '').trim();
  if (!brut) fail('VALIDATION', 'Le contenu du relevé bancaire est vide.', { field: 'contenu' });
  if (formatForce === 'csv' || formatForce === 'ofx') return formatForce;
  if (/OFXHEADER\s*:|<OFX\b|<STMTTRN\b/i.test(brut)) return 'ofx';
  return 'csv';
}

/** Convertit une date bancaire (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, `YYYYMMDD...`) en ISO `YYYY-MM-DD`. */
export function normaliserDateBancaire(valeur) {
  const s = String(valeur ?? '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return isCalendarDate(s) ? s : null;
  const fr = /^(\d{2})[/.-](\d{2})[/.-](\d{4})$/.exec(s);
  if (fr) {
    const iso = `${fr[3]}-${fr[2]}-${fr[1]}`;
    return isCalendarDate(iso) ? iso : null;
  }
  const ofx = /^(\d{4})(\d{2})(\d{2})/.exec(s);
  if (ofx) {
    const iso = `${ofx[1]}-${ofx[2]}-${ofx[3]}`;
    return isCalendarDate(iso) ? iso : null;
  }
  return null;
}

/** Convertit un montant texte bancaire (`-45,90 €`, `1 234,56`, `+120.00`, `(45.00)`) en centimes signés (entier). */
export function parserMontantSigneCents(valeur) {
  if (typeof valeur === 'number' && Number.isFinite(valeur)) return Math.round(valeur * 100);
  let s = String(valeur ?? '').trim();
  if (!s) return null;
  let negatif = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negatif = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[€$£\u00A0\u202F\s]/g, '').replace(/[−–—]/g, '-');
  if (!s || s === '-' || s === '+') return null;
  if (s.startsWith('-')) { negatif = true; s = s.slice(1); }
  else if (s.startsWith('+')) { s = s.slice(1); }

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    s = lastComma > lastDot ? s.replaceAll('.', '').replace(',', '.') : s.replaceAll(',', '');
  } else if (lastComma > -1) {
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 ? s.replaceAll(',', '') : s.replace(',', '.');
  }
  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  const cents = Math.round(num * 100);
  return negatif ? -Math.abs(cents) : cents;
}

/** Découpe une ligne CSV conforme RFC 4180 (guillemets doublés). */
function decouperLigneCsv(ligne, sep) {
  const cellules = [];
  let courante = '';
  let dansGuillemets = false;
  for (let i = 0; i < ligne.length; i += 1) {
    const c = ligne[i];
    if (dansGuillemets) {
      if (c === '"') {
        if (ligne[i + 1] === '"') { courante += '"'; i += 1; }
        else dansGuillemets = false;
      } else {
        courante += c;
      }
    } else if (c === '"') {
      dansGuillemets = true;
    } else if (c === sep) {
      cellules.push(courante.trim());
      courante = '';
    } else {
      courante += c;
    }
  }
  cellules.push(courante.trim());
  return cellules;
}

/** Détecte le séparateur CSV dominant sur la ligne d'en-tête (`;`, `,` ou `\t`). */
function detecterSeparateurCsv(ligne) {
  const scores = [';', ',', '\t'].map((sep) => ({ sep, n: decouperLigneCsv(ligne, sep).length }));
  scores.sort((a, b) => b.n - a.n);
  return scores[0].n > 1 ? scores[0].sep : ';';
}

const COLS_DATE = new Set(['date', 'date operation', 'date comptable', 'date valeur', 'dateop', 'jour', 'dtposted']);
const COLS_LIBELLE = new Set(['libelle', 'label', 'description', 'memo', 'intitule', 'tiers', 'detail', 'operation', 'name']);
const COLS_MONTANT = new Set(['montant', 'amount', 'valeur', 'montant eur', 'montant euro', 'somme', 'trnamt']);
const COLS_DEBIT = new Set(['debit', 'depense', 'sortie', 'debit eur']);
const COLS_CREDIT = new Set(['credit', 'recette', 'entree', 'credit eur']);
const COLS_POSTE = new Set(['poste', 'categorie', 'costcenter', 'costcenterref', 'centre de cout']);

function trouverIndexColonne(entetes, dictionnaire) {
  return entetes.findIndex((h) => dictionnaire.has(h));
}

/** Parse un relevé CSV (séparateur auto `;`, `,`, `\t`, montant signé ou colonnes Débit/Crédit). */
export function parserCsvBancaire(contenu) {
  const brut = String(contenu ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lignesBrutes = brut.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lignesBrutes.length < 2) {
    fail('VALIDATION', 'Le relevé CSV doit contenir une ligne d’en-tête et au moins une écriture.', { field: 'contenu' });
  }

  let idxEntete = 0;
  let sep = ';';
  let entetes = [];
  for (let i = 0; i < Math.min(lignesBrutes.length, 10); i += 1) {
    const s = detecterSeparateurCsv(lignesBrutes[i]);
    const cols = decouperLigneCsv(lignesBrutes[i], s).map(normaliserTexteImport);
    if (trouverIndexColonne(cols, COLS_DATE) >= 0 && (trouverIndexColonne(cols, COLS_MONTANT) >= 0 || trouverIndexColonne(cols, COLS_DEBIT) >= 0)) {
      idxEntete = i;
      sep = s;
      entetes = cols;
      break;
    }
  }
  const iDate = trouverIndexColonne(entetes, COLS_DATE);
  const iLibelle = trouverIndexColonne(entetes, COLS_LIBELLE);
  const iMontant = trouverIndexColonne(entetes, COLS_MONTANT);
  const iDebit = trouverIndexColonne(entetes, COLS_DEBIT);
  const iCredit = trouverIndexColonne(entetes, COLS_CREDIT);
  const iPoste = trouverIndexColonne(entetes, COLS_POSTE);

  if (iDate < 0 || (iMontant < 0 && iDebit < 0 && iCredit < 0)) {
    fail('VALIDATION', 'Colonnes CSV non reconnues : attendu au moins Date et Montant (ou Débit / Crédit).', { field: 'contenu' });
  }

  const lignes = [];
  const erreurs = [];
  for (let i = idxEntete + 1; i < lignesBrutes.length; i += 1) {
    if (lignes.length >= IMPORT_MAX_LIGNES) {
      erreurs.push({ ligne: i + 1, message: `Limite de ${IMPORT_MAX_LIGNES} lignes atteinte.` });
      break;
    }
    const cols = decouperLigneCsv(lignesBrutes[i], sep);
    const date = normaliserDateBancaire(cols[iDate]);
    const label = (iLibelle >= 0 ? cols[iLibelle] : '').trim() || 'Opération importée';

    let signeCents = null;
    if (iMontant >= 0 && cols[iMontant]) {
      signeCents = parserMontantSigneCents(cols[iMontant]);
    } else {
      const deb = iDebit >= 0 ? parserMontantSigneCents(cols[iDebit]) : null;
      const cred = iCredit >= 0 ? parserMontantSigneCents(cols[iCredit]) : null;
      if (deb !== null && deb !== 0) signeCents = -Math.abs(deb);
      else if (cred !== null && cred !== 0) signeCents = Math.abs(cred);
    }

    if (!date) {
      erreurs.push({ ligne: i + 1, message: `Date invalide : « ${cols[iDate] ?? ''} ».` });
      continue;
    }
    if (signeCents === null || signeCents === 0) {
      erreurs.push({ ligne: i + 1, message: `Montant nul ou illisible pour « ${label} ».` });
      continue;
    }

    const direction = signeCents < 0 ? 'charge' : 'income';
    const amountCents = Math.abs(signeCents);
    lignes.push({
      numero: i + 1,
      date,
      direction,
      label: label.slice(0, 140),
      amountCents,
      amount: Number((amountCents / 100).toFixed(2)),
      costCenterHint: iPoste >= 0 && cols[iPoste] ? cols[iPoste].trim() : null,
      fitId: null,
    });
  }
  return { lignes, erreurs };
}

/** Extrait la valeur d'une balise OFX 1.x (`<TAG>val`) ou OFX 2.x (`<TAG>val</TAG>`). */
function lireBaliseOfx(bloc, tag) {
  const xml = new RegExp(`<${tag}>([^<]*)</${tag}>`, 'i').exec(bloc);
  if (xml) return xml[1].trim();
  const sgml = new RegExp(`<${tag}>([^\r\n<]+)`, 'i').exec(bloc);
  return sgml ? sgml[1].trim() : null;
}

/** Parse un relevé OFX / QFX (version 1.x SGML ou 2.x XML). */
export function parserOfxBancaire(contenu) {
  const brut = String(contenu ?? '');
  const blocs = [...brut.matchAll(/<STMTTRN\b[^>]*>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN\b|<\/BANKTRANLIST>|$))/gi)];
  if (!blocs.length) {
    fail('VALIDATION', 'Aucune transaction <STMTTRN> trouvée dans le fichier OFX.', { field: 'contenu' });
  }

  const lignes = [];
  const erreurs = [];
  for (let i = 0; i < blocs.length; i += 1) {
    if (lignes.length >= IMPORT_MAX_LIGNES) {
      erreurs.push({ ligne: i + 1, message: `Limite de ${IMPORT_MAX_LIGNES} transactions atteinte.` });
      break;
    }
    const bloc = blocs[i][1];
    const date = normaliserDateBancaire(lireBaliseOfx(bloc, 'DTPOSTED') ?? lireBaliseOfx(bloc, 'DTUSER'));
    const signeCents = parserMontantSigneCents(lireBaliseOfx(bloc, 'TRNAMT'));
    const name = lireBaliseOfx(bloc, 'NAME') ?? '';
    const memo = lireBaliseOfx(bloc, 'MEMO') ?? '';
    const fitId = lireBaliseOfx(bloc, 'FITID');
    const label = (name && memo && !name.toLowerCase().includes(memo.toLowerCase()) ? `${name} — ${memo}` : (name || memo || 'Opération OFX')).trim();

    if (!date) {
      erreurs.push({ ligne: i + 1, message: `Date OFX invalide pour « ${label} ».` });
      continue;
    }
    if (signeCents === null || signeCents === 0) {
      erreurs.push({ ligne: i + 1, message: `Montant OFX nul ou illisible pour « ${label} ».` });
      continue;
    }

    const direction = signeCents < 0 ? 'charge' : 'income';
    const amountCents = Math.abs(signeCents);
    lignes.push({
      numero: i + 1,
      date,
      direction,
      label: label.slice(0, 140),
      amountCents,
      amount: Number((amountCents / 100).toFixed(2)),
      costCenterHint: null,
      fitId: fitId ? fitId.slice(0, 80) : null,
    });
  }
  return { lignes, erreurs };
}

/** Extrait un FITID bancaire déjà enregistré dans la note d'une opération (`Import bancaire (FITID)`). */
function extraireFitIdNote(note) {
  const m = /Import bancaire \(([^)]+)\)/.exec(String(note ?? ''));
  return m ? m[1].trim() : null;
}

/** Nombre entier de jours calendaires entre deux dates ISO `YYYY-MM-DD`. */
function ecartJoursIso(dateA, dateB) {
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.POSITIVE_INFINITY;
  return Math.round(Math.abs(a - b) / 86_400_000);
}

const MOTS_BRUIT_BANCAIRE = new Set([
  'carte', 'paiement', 'virement', 'prelevement', 'prlv', 'vir', 'sepa', 'cheque', 'retrait',
  'ach', 'fac', 'facture', 'eur', 'fra', 'paris', 'france', 'mensuel', 'operation', 'importee',
  'web', 'sarl', 'sas', 'eurl', 'pour', 'avec', 'dans', 'vers', 'chez',
]);

/** Extrait les jetons significatifs d'un libellé bancaire pour l'apprentissage sur historique. */
export function extraireMotsSignificatifs(label) {
  return normaliserTexteImport(label)
    .split(' ')
    .filter((mot) => mot.length >= 3 && !/^\d+$/.test(mot) && !MOTS_BRUIT_BANCAIRE.has(mot));
}

/** Dictionnaire standard de mots-clés marchands → poste standard Forecast (appliqué si le poste existe sur le compte). */
const MOTS_CLES_POSTES = [
  { direction: 'charge', ref: 'std:alimentation', motifs: ['carrefour', 'leclerc', 'auchan', 'lidl', 'monoprix', 'franprix', 'intermarche', 'super u', 'casino', 'biocoop', 'picard', 'boulangerie', 'supermarche', 'epicerie', 'restaurant', 'ubereats', 'deliveroo', 'alimentation'] },
  { direction: 'charge', ref: 'std:logement', motifs: ['loyer', 'edf', 'engie', 'veolia', 'totalenergies', 'assurance habitation', 'syndic', 'copropriete', 'ikea', 'leroy merlin', 'castorama', 'bricorama', 'logement'] },
  { direction: 'charge', ref: 'std:transport', motifs: ['sncf', 'ratp', 'navigo', 'uber', 'bolt', 'essence', 'carburant', 'peage', 'autoroute', 'vinci autoroute', 'sanef', 'blablacar', 'parking', 'garage', 'air france', 'easyjet', 'transport'] },
  { direction: 'charge', ref: 'std:sante', motifs: ['pharmacie', 'doctolib', 'medecin', 'dentiste', 'mutuelle', 'alan', 'laboratoire', 'optique', 'hopital', 'clinique', 'sante'] },
  { direction: 'charge', ref: 'std:loisirs', motifs: ['netflix', 'spotify', 'disney', 'cinema', 'ugc', 'pathe', 'fnac', 'cultura', 'decathlon', 'steam', 'playstation', 'nintendo', 'basic fit', 'booking', 'airbnb', 'hotel', 'loisir'] },
  { direction: 'charge', ref: 'std:enfants', motifs: ['creche', 'cantine', 'ecole', 'garderie', 'scolarite', 'periscolaire', 'jouet', 'enfant'] },
  { direction: 'income', ref: 'std:salaires', motifs: ['salaire', 'paie', 'remuneration', 'traitement', 'prime', 'employeur'] },
  { direction: 'income', ref: 'std:allocations', motifs: ['caf', 'allocation', 'apl', 'france travail', 'pole emploi', 'cpam'] },
];

/** Construit les index des opérations existantes (empreintes exactes, FITID, détection floue ±2j et apprentissage postes). */
function indexerExistantes(operationsExistantes) {
  const empreintes = new Map();
  const parFitId = new Map();
  const parDirectionMontant = new Map();
  const postesParLibelle = new Map();
  const postesParMot = new Map();

  for (const op of operationsExistantes) {
    if (!op || op.status === 'cancelled') continue;
    const date = op.realizedDate ?? op.date;
    const amountCents = op.realizedAmountCents ?? op.amountCents ?? 0;
    const direction = op.direction === 'income' ? 'income' : 'charge';
    const key = empreinteOperation({ date, direction, amountCents, label: op.label });
    if (!empreintes.has(key)) empreintes.set(key, op.id);

    const fitId = extraireFitIdNote(op.note);
    if (fitId && !parFitId.has(fitId)) parFitId.set(fitId, op.id);

    const cleMontant = `${direction}|${amountCents}`;
    const liste = parDirectionMontant.get(cleMontant) ?? [];
    liste.push({ id: op.id, date, normLabel: normaliserTexteImport(op.label) });
    parDirectionMontant.set(cleMontant, liste);

    const ref = op.costCenterRef
      ?? op.costCenterId
      ?? (op.standardCostCenter ? `std:${op.standardCostCenter}` : null);
    if (ref) {
      const cleLib = `${direction}|${normaliserTexteImport(op.label)}`;
      if (cleLib.length > direction.length + 1) postesParLibelle.set(cleLib, ref);
      for (const mot of extraireMotsSignificatifs(op.label)) {
        const cleMot = `${direction}|${mot}`;
        let comptes = postesParMot.get(cleMot);
        if (!comptes) {
          comptes = new Map();
          postesParMot.set(cleMot, comptes);
        }
        comptes.set(ref, (comptes.get(ref) ?? 0) + 1);
      }
    }
  }
  return { empreintes, parFitId, parDirectionMontant, postesParLibelle, postesParMot };
}

/** Résout un poste candidat par référence exacte ou nom normalisé parmi les postes du même sens. */
function trouverPosteExact(indice, candidats) {
  if (!indice) return null;
  const brut = String(indice).trim();
  if (!brut) return null;
  const parRef = candidats.find((p) => p.ref === brut);
  if (parRef) return parRef.ref;
  const norm = normaliserTexteImport(brut);
  const parNom = candidats.find((p) => normaliserTexteImport(p.label) === norm);
  return parNom ? parNom.ref : null;
}

/** Détermine le poste le plus pertinent et sa source (`csv` > `regle` > `historique` > `mot_cle` > `defaut`). */
function suggererPoste({
  indice,
  label,
  direction,
  postes,
  defautCharge,
  defautRevenu,
  reglesCategorisation,
  indexHistorique,
}) {
  const candidats = postes.filter((p) => !p.direction || p.direction === direction);
  const refsDisponibles = new Set(candidats.map((p) => p.ref));
  const defaut = direction === 'income'
    ? (candidats.find((p) => p.ref === defautRevenu)?.ref ?? candidats[0]?.ref ?? defautRevenu)
    : (candidats.find((p) => p.ref === defautCharge)?.ref ?? candidats[0]?.ref ?? defautCharge);

  // 1. Indice explicite (colonne CSV ou choix utilisateur)
  const explicite = trouverPosteExact(indice, candidats);
  if (explicite) return { costCenterRef: explicite, categorieSource: 'csv' };

  const normLabel = normaliserTexteImport(label);

  // 2. Règles personnalisées passées par l'appelant
  if (Array.isArray(reglesCategorisation) && reglesCategorisation.length) {
    for (const regle of reglesCategorisation) {
      if (!regle?.motif || !regle?.costCenterRef) continue;
      if (regle.direction && regle.direction !== direction) continue;
      const motif = normaliserTexteImport(regle.motif);
      if (!motif || !normLabel.includes(motif)) continue;
      const cible = trouverPosteExact(regle.costCenterRef, candidats);
      if (cible) return { costCenterRef: cible, categorieSource: 'regle' };
    }
  }

  // 3. Apprentissage sur l'historique réel du budget (libellé exact puis jetons majoritaires)
  if (indexHistorique) {
    const exactHist = indexHistorique.postesParLibelle.get(`${direction}|${normLabel}`);
    if (exactHist && refsDisponibles.has(exactHist)) {
      return { costCenterRef: exactHist, categorieSource: 'historique' };
    }
    const votes = new Map();
    for (const mot of extraireMotsSignificatifs(label)) {
      const comptes = indexHistorique.postesParMot.get(`${direction}|${mot}`);
      if (!comptes) continue;
      for (const [ref, n] of comptes.entries()) {
        if (!refsDisponibles.has(ref)) continue;
        votes.set(ref, (votes.get(ref) ?? 0) + n);
      }
    }
    if (votes.size) {
      const [meilleurRef] = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return { costCenterRef: meilleurRef, categorieSource: 'historique' };
    }
  }

  // 4. Dictionnaire standard de mots-clés marchands
  for (const regle of MOTS_CLES_POSTES) {
    if (regle.direction !== direction || !refsDisponibles.has(regle.ref)) continue;
    if (regle.motifs.some((m) => normLabel.includes(m))) {
      return { costCenterRef: regle.ref, categorieSource: 'mot_cle' };
    }
  }

  // 5. Poste par défaut
  return { costCenterRef: defaut, categorieSource: 'defaut' };
}

/** Cherche un doublon probable (même sens, même montant au centime près, date à ±2 jours calendaires). */
function chercherDoublonProbable(indexExistantes, { date, direction, amountCents }, fenetreJours = 2) {
  const candidats = indexExistantes.parDirectionMontant.get(`${direction}|${amountCents}`);
  if (!candidats?.length) return null;
  let meilleur = null;
  for (const op of candidats) {
    const ecart = ecartJoursIso(date, op.date);
    if (ecart <= fenetreJours && (!meilleur || ecart < meilleur.ecart)) {
      meilleur = { id: op.id, ecart };
    }
  }
  return meilleur;
}

/** Enrichit une liste de lignes avec empreinte, auto-catégorisation intelligente, détection de doublons (exact, FITID, lot, flou ±2j) et totaux. */
export function enrichirLignesImport(brutes, operationsExistantes, {
  postes = [],
  defaultCostCenterRef = DEFAUT_POSTE_CHARGE,
  defaultIncomeCostCenterRef = DEFAUT_POSTE_REVENU,
  reglesCategorisation = [],
  fenetreJoursFlou = 2,
} = {}) {
  if (!Array.isArray(brutes)) fail('VALIDATION', 'Une liste de lignes est attendue.', { field: 'lignes' });
  if (brutes.length > IMPORT_MAX_LIGNES) {
    fail('VALIDATION', `L’import est limité à ${IMPORT_MAX_LIGNES} lignes par lot.`, { field: 'lignes', max: IMPORT_MAX_LIGNES, count: brutes.length });
  }
  const existantes = indexerExistantes(operationsExistantes);
  const vuesDansLot = new Set();
  const lignes = [];
  let nouvelles = 0;
  let doublons = 0;
  let doublonsProbables = 0;
  let autoCategorisees = 0;
  let totalChargesCents = 0;
  let totalRevenusCents = 0;

  for (const l of brutes) {
    if (!l || typeof l !== 'object') continue;
    const amountCents = Number.isSafeInteger(l.amountCents)
      ? l.amountCents
      : Math.abs(parserMontantSigneCents(l.amount) ?? 0);
    const amount = Number((amountCents / 100).toFixed(2));
    const direction = l.direction === 'income' ? 'income' : 'charge';
    const label = String(l.label ?? '').trim().slice(0, 140) || 'Opération importée';
    const date = normaliserDateBancaire(l.date);
    if (!date || amountCents <= 0) continue;

    const fingerprint = empreinteOperation({ date, direction, amountCents, label });
    const parEmpreinte = existantes.empreintes.get(fingerprint) ?? null;
    const parFitId = !parEmpreinte && l.fitId ? (existantes.parFitId.get(l.fitId) ?? null) : null;
    const doublonOperationId = parEmpreinte ?? parFitId;
    const doublonInterne = !doublonOperationId && vuesDansLot.has(fingerprint);
    const estDoublon = Boolean(doublonOperationId || doublonInterne);
    vuesDansLot.add(fingerprint);

    const probable = !estDoublon
      ? chercherDoublonProbable(existantes, { date, direction, amountCents }, fenetreJoursFlou)
      : null;
    const doublonProbable = Boolean(probable);
    const doublonType = parEmpreinte
      ? 'exact'
      : parFitId
        ? 'fitId'
        : doublonInterne
          ? 'lot'
          : doublonProbable
            ? 'flou'
            : null;

    const { costCenterRef, categorieSource } = suggererPoste({
      indice: l.costCenterRef ?? l.costCenterHint,
      label,
      direction,
      postes,
      defautCharge: defaultCostCenterRef,
      defautRevenu: defaultIncomeCostCenterRef,
      reglesCategorisation,
      indexHistorique: existantes,
    });

    if (estDoublon) doublons += 1;
    else nouvelles += 1;
    if (doublonProbable) doublonsProbables += 1;
    if (categorieSource !== 'defaut' && categorieSource !== 'csv') autoCategorisees += 1;
    if (direction === 'charge') totalChargesCents += amountCents;
    else totalRevenusCents += amountCents;

    lignes.push({
      numero: l.numero ?? lignes.length + 1,
      date,
      direction,
      label,
      amount,
      amountCents,
      costCenterRef,
      categorieSource,
      fitId: l.fitId ?? null,
      fingerprint,
      estDoublon,
      doublonType,
      doublonOperationId,
      doublonProbable,
      doublonProbableOperationId: probable?.id ?? null,
      doublonEcartJours: probable?.ecart ?? null,
      selectionnee: !estDoublon,
      ...(l.malgreDoublon === true ? { malgreDoublon: true } : {}),
    });
  }

  return {
    lignes,
    totaux: {
      total: lignes.length,
      nouvelles,
      doublons,
      doublonsProbables,
      autoCategorisees,
      totalChargesCents,
      totalRevenusCents,
    },
  };
}

/** Analyse complète d'un relevé texte (CSV ou OFX) contre les opérations existantes du budget cible. */
export function analyserImportBancaire(contenu, operationsExistantes, {
  format = 'auto',
  postes = [],
  defaultCostCenterRef = DEFAUT_POSTE_CHARGE,
  defaultIncomeCostCenterRef = DEFAUT_POSTE_REVENU,
  reglesCategorisation = [],
  fenetreJoursFlou = 2,
} = {}) {
  const fmt = detecterFormatBancaire(contenu, format);
  const { lignes: brutes, erreurs } = fmt === 'ofx' ? parserOfxBancaire(contenu) : parserCsvBancaire(contenu);
  const { lignes, totaux } = enrichirLignesImport(brutes, operationsExistantes, {
    postes,
    defaultCostCenterRef,
    defaultIncomeCostCenterRef,
    reglesCategorisation,
    fenetreJoursFlou,
  });
  return {
    format: fmt,
    lignes,
    totaux: { ...totaux, invalides: erreurs.length },
    erreurs,
  };
}
