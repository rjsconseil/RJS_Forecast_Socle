// Champs obligatoires (Réglages › Champs obligatoires) : pour chaque formulaire du site, les champs que l'administration
// rend obligatoires en plus de ceux que le système exige déjà. Un seul paramètre porte tous les choix, et une seule règle
// les applique, à l'entrée du CHUB : aucun service n'a à les connaître.
//
// Un formulaire (catalogue du produit, extension `chubFormulaires`) réunit les demandes qui enregistrent la même saisie :
//   { cle, nom, section, creations, modifications, champs, ajoutRapide? }
// et chacun de ses champs dit son statut :
//   - `systeme` : le service le refuse déjà vide, il ne se règle pas ;
//   - `defaut`  : le service le remplit quand il manque (`defaut` dit avec quoi), il ne se règle pas ;
//   - `choix`   : facultatif d'origine, il peut devenir obligatoire ici.
// À la création, un champ obligatoire absent ou vide est refusé. À la modification, seul un champ envoyé vide l'est : une
// modification partielle (une seule valeur changée) n'a pas à renvoyer les autres.
import { fail } from '../m_erreurs.mjs';

export const CHAMPS_OBLIGATOIRES_PARAMETER = 'chub.champsObligatoires';
export const STATUTS_DE_CHAMP = Object.freeze(['systeme', 'defaut', 'choix']);

const estVide = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const clesDe = (champ) => champ.cles ?? [champ.champ];

/** Contrôle le catalogue des formulaires à l'ouverture : clés uniques, statuts connus, une demande dans un seul formulaire. */
export function verifierFormulaires(formulaires) {
  const cles = new Set();
  const demandes = new Set();
  for (const f of formulaires) {
    if (cles.has(f.cle)) throw new Error(`Formulaire déclaré deux fois : ${f.cle}`);
    cles.add(f.cle);
    for (const code of [...f.creations, ...f.modifications]) {
      if (demandes.has(code)) throw new Error(`Formulaire ${f.cle} : la demande ${code} appartient déjà à un autre formulaire.`);
      demandes.add(code);
    }
    for (const c of f.champs) if (!STATUTS_DE_CHAMP.includes(c.statut)) throw new Error(`Formulaire ${f.cle}, champ ${c.champ} : statut inconnu (${c.statut}).`);
  }
  return formulaires;
}

/** Déclare le paramètre unique des champs obligatoires : `{ <formulaire>: [champs] }`, vide d'origine. */
export function registerChampsObligatoires(parameters, formulaires) {
  verifierFormulaires(formulaires);
  const reglables = new Map(formulaires.map((f) => [f.cle, new Set(f.champs.filter((c) => c.statut === 'choix').map((c) => c.champ))]));
  parameters.register({
    key: CHAMPS_OBLIGATOIRES_PARAMETER, module: 'administration', group: 'CHUB', type: 'object', default: {},
    label: 'Champs obligatoires',
    description: 'Pour chaque formulaire du site, les champs à remplir en plus de ceux que le système exige déjà. Sans choix, ils restent facultatifs.',
    validate(v) {
      for (const [cle, champs] of Object.entries(v)) {
        const admis = reglables.get(cle);
        if (!admis) fail('VALIDATION', `Formulaire inconnu : ${cle}.`, { field: 'value' });
        if (!Array.isArray(champs) || new Set(champs).size !== champs.length) fail('VALIDATION', `Formulaire ${cle} : une liste de champs sans doublon est attendue.`, { field: 'value' });
        const refuse = champs.find((c) => !admis.has(c));
        if (refuse !== undefined) fail('VALIDATION', `Formulaire ${cle} : le champ ${refuse} ne se règle pas.`, { field: 'value' });
      }
    },
  });
}

/** Les champs rendus obligatoires, formulaire par formulaire : `{ operation: ['note'] }` (formulaires sans choix absents). */
export function champsObligatoiresEnVigueur(parameters, state) {
  if (!parameters.defs.has(CHAMPS_OBLIGATOIRES_PARAMETER)) return {};
  return Object.fromEntries(Object.entries(parameters.value(state, CHAMPS_OBLIGATOIRES_PARAMETER)).filter(([, champs]) => champs.length));
}

/** La page de réglage : chaque formulaire, ses champs, leur statut et ce qui est obligatoire aujourd'hui. */
export function champsObligatoiresOf(parameters, state, formulaires) {
  const p = parameters.effective(state, CHAMPS_OBLIGATOIRES_PARAMETER);
  return {
    parametre: { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt, value: p.value },
    formulaires: formulaires.map((f) => ({
      cle: f.cle,
      nom: f.nom,
      section: f.section,
      ajoutRapide: f.ajoutRapide ?? null,
      demandes: [...f.creations, ...f.modifications],
      champs: f.champs.map((c) => ({
        champ: c.champ,
        nom: c.nom,
        statut: c.statut,
        precision: c.precision ?? null,
        obligatoire: c.statut === 'systeme' || (c.statut === 'choix' && Boolean(p.value[f.cle]?.includes(c.champ))),
      })),
    })),
  };
}

/** Contrôle d'une demande contre les champs obligatoires : `exiger(parameters, state, demande, corps)`. */
export function createChampsObligatoires(formulaires) {
  const parDemande = new Map();
  for (const f of formulaires) {
    for (const code of f.creations) parDemande.set(code, { formulaire: f, creation: true });
    for (const code of f.modifications) parDemande.set(code, { formulaire: f, creation: false });
  }

  function exiger(parameters, state, demande, corps) {
    const { formulaire, creation } = parDemande.get(demande);
    const voulus = champsObligatoiresEnVigueur(parameters, state)[formulaire.cle];
    if (!voulus) return;
    for (const c of formulaire.champs) {
      if (!voulus.includes(c.champ) || c.sauf?.includes(demande) || (creation && c.quand && !c.quand(corps))) continue;
      const cles = clesDe(c);
      const envoyees = cles.filter((k) => Object.hasOwn(corps, k) && corps[k] !== undefined);
      const manque = creation ? cles.every((k) => estVide(corps[k])) : envoyees.some((k) => estVide(corps[k]));
      if (manque) {
        const field = envoyees[0] ?? cles[0];
        fail('VALIDATION', `Le champ « ${c.nom} » est obligatoire pour « ${formulaire.nom} » (Réglages › Champs obligatoires).`, { field, formulaire: formulaire.cle, regle: CHAMPS_OBLIGATOIRES_PARAMETER });
      }
    }
  }

  return { concerne: (demande) => parDemande.has(demande), exiger };
}
