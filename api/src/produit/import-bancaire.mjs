// Analyseur technique de relevés bancaires (CSV français/international et OFX 1.x / 2.x) + détection de doublons.
// Module purement technique de décodage de format (aucune dépendance externe, aucune mutation de base).
import { fail } from '../moteur/m_erreurs.mjs';
import { isCalendarDate } from '../moteur/m_validation.mjs';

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

/** Construit l'index des empreintes existantes sur les opérations actives du budget cible. */
function indexerExistantes(operationsExistantes) {
  const index = new Map();
  for (const op of operationsExistantes) {
    if (!op || op.status === 'cancelled') continue;
    const date = op.realizedDate ?? op.date;
    const amountCents = op.realizedAmountCents ?? op.amountCents ?? 0;
    const key = empreinteOperation({ date, direction: op.direction, amountCents, label: op.label });
    if (!index.has(key)) index.set(key, op.id);
  }
  return index;
}

/** Résout un poste par référence exacte ou nom normalisé parmi les postes du même sens du compte. */
function resoudrePoste(indice, direction, postes, defautCharge, defautRevenu) {
  const candidats = postes.filter((p) => !p.direction || p.direction === direction);
  const defaut = direction === 'income'
    ? (candidats.find((p) => p.ref === defautRevenu)?.ref ?? candidats[0]?.ref ?? defautRevenu)
    : (candidats.find((p) => p.ref === defautCharge)?.ref ?? candidats[0]?.ref ?? defautCharge);
  if (!indice) return defaut;
  const brut = String(indice).trim();
  const parRef = candidats.find((p) => p.ref === brut);
  if (parRef) return parRef.ref;
  const norm = normaliserTexteImport(brut);
  const parNom = candidats.find((p) => normaliserTexteImport(p.label) === norm);
  return parNom ? parNom.ref : defaut;
}

/** Enrichit une liste de lignes avec empreinte, détection de doublons (base + intra-lot) et totaux d'aperçu. */
export function enrichirLignesImport(brutes, operationsExistantes, {
  postes = [],
  defaultCostCenterRef = DEFAUT_POSTE_CHARGE,
  defaultIncomeCostCenterRef = DEFAUT_POSTE_REVENU,
} = {}) {
  const existantes = indexerExistantes(operationsExistantes);
  const vuesDansLot = new Set();
  const lignes = [];
  let nouvelles = 0;
  let doublons = 0;
  let totalChargesCents = 0;
  let totalRevenusCents = 0;

  for (const l of brutes) {
    const amountCents = l.amountCents ?? Math.abs(parserMontantSigneCents(l.amount) ?? 0);
    const amount = Number((amountCents / 100).toFixed(2));
    const direction = l.direction === 'income' ? 'income' : 'charge';
    const label = String(l.label ?? '').trim().slice(0, 140) || 'Opération importée';
    const date = normaliserDateBancaire(l.date);
    if (!date || amountCents <= 0) continue;

    const fingerprint = empreinteOperation({ date, direction, amountCents, label });
    const doublonOperationId = existantes.get(fingerprint) ?? null;
    const doublonInterne = !doublonOperationId && vuesDansLot.has(fingerprint);
    const estDoublon = Boolean(doublonOperationId || doublonInterne);
    vuesDansLot.add(fingerprint);

    const costCenterRef = resoudrePoste(
      l.costCenterRef ?? l.costCenterHint,
      direction,
      postes,
      defaultCostCenterRef,
      defaultIncomeCostCenterRef,
    );

    if (estDoublon) doublons += 1;
    else nouvelles += 1;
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
      fitId: l.fitId ?? null,
      fingerprint,
      estDoublon,
      doublonOperationId,
      selectionnee: !estDoublon,
    });
  }

  return {
    lignes,
    totaux: {
      total: lignes.length,
      nouvelles,
      doublons,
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
} = {}) {
  const fmt = detecterFormatBancaire(contenu, format);
  const { lignes: brutes, erreurs } = fmt === 'ofx' ? parserOfxBancaire(contenu) : parserCsvBancaire(contenu);
  const { lignes, totaux } = enrichirLignesImport(brutes, operationsExistantes, {
    postes,
    defaultCostCenterRef,
    defaultIncomeCostCenterRef,
  });
  return {
    format: fmt,
    lignes,
    totaux: { ...totaux, invalides: erreurs.length },
    erreurs,
  };
}
