// Exports du récapitulatif à date : une page HTML à imprimer (ou à enregistrer en PDF), un texte Markdown et un tableau
// CSV de tous les mouvements. Mêmes chiffres et mêmes droits que l'écran.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { centsTexte, date as jourTexte } from '../../../../m_moteur/api/m_settings/m_number_format.mjs';
import { listePartage } from '../../../../shared/produit/etats-partage.mjs';

const euro = (cents) => (cents === null || cents === undefined ? '' : centsTexte(cents, 'tableau'));
const jour = (valeur) => (valeur ? jourTexte(valeur) : '');
const ETATS_DU_FLUX = Object.freeze({ regle: 'Réglé', engage: 'Engagé', prevu: 'Prévu' });

/** Le récapitulatif en sections de tableaux, communes à la page HTML et au texte Markdown. */
function sections(r) {
  const s = r.synthese;
  return [
    { titre: 'Synthèse du cycle', colonnes: ['Élément', 'Montant'], lignes: [
      ['Revenus reçus', euro(s.revenusRecusCents)], ['Revenus attendus sur le cycle', euro(s.revenusAttendusCents)], ['Dépenses réglées', euro(s.depensesRegleesCents)],
      ['Dépenses engagées', euro(s.depensesEngageesCents)], ['Dépenses prévues', euro(s.depensesPrevuesCents)], ['Solde réalisé', euro(s.soldeRealiseCents)], ['Solde projeté en fin de cycle', euro(s.soldeProjeteCents)],
    ] },
    { titre: 'Par poste', colonnes: ['Poste', 'Prévu', 'Engagé', 'Réglé', 'Plafond', 'Marge'], lignes: r.postes.map((p) => [p.nom ?? 'Sans poste', euro(p.prevuCents), euro(p.engageCents), euro(p.regleCents), euro(p.plafondCents), euro(p.margeCents)]) },
    { titre: 'Par membre', colonnes: ['Membre', 'Attendu', 'Versé au pot', 'Payé directement', 'Écart', 'Cumul'], lignes: r.membres.map((m) => [m.nom, euro(m.attenduCents), euro(m.verseCents), euro(m.payeCents), euro(m.ecartCents), euro(m.cumulCents)]) },
    { titre: 'Pour équilibrer les comptes', colonnes: ['De', 'Vers', 'Montant'], lignes: r.equilibre.map((e) => [e.de ?? 'Pot commun', e.vers ?? 'Pot commun', euro(e.montantCents)]) },
    { titre: 'Projets', colonnes: ['Projet', 'Enveloppe', 'Réglé', 'Engagé', 'Disponible à répartir', 'Votes ouverts'], lignes: r.projets.map((p) => [p.titre, euro(p.enveloppeCents), euro(p.regleCents), euro(p.engageCents), euro(p.disponibleCents), String(p.sujetsOuverts)]) },
    { titre: 'Patrimoine et objectifs', colonnes: ['Élément', 'Montant', 'Avancement'], lignes: [
      ...(r.patrimoine ? [['Épargne du foyer', euro(r.patrimoine.stockCents), ''], ['Réservé aux projets', euro(r.patrimoine.reserveCents), ''], ['Disponible', euro(r.patrimoine.libreCents), '']] : []),
      ...r.objectifs.map((o) => [o.nom, `${euro(o.placeCents)} sur ${euro(o.cibleCents)}`, `${o.avancement} %`]),
    ] },
    { titre: 'Points d’attention', colonnes: ['Sujet', 'Date', 'Montant'], lignes: r.alertes.map((a) => [a.libelle, jour(a.date), euro(a.montantCents)]) },
  ].filter((section) => section.lignes.length);
}

const proteger = (texte) => String(texte ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const barrer = (texte) => String(texte ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

function enHtml(titre, r) {
  const tableau = ({ titre: nom, colonnes, lignes }) => `<h2>${proteger(nom)}</h2><table><thead><tr>${colonnes.map((c) => `<th>${proteger(c)}</th>`).join('')}</tr></thead><tbody>${
    lignes.map((l) => `<tr>${l.map((c) => `<td>${proteger(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${proteger(titre)}</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 20px}h1{font-size:26px}h2{font-size:18px;margin-top:28px}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 10px;border-bottom:1px solid}td+td,th+th{text-align:right}h2,tr{break-inside:avoid}@media print{body{margin:0}}
</style></head><body><h1>${proteger(titre)}</h1><p>${proteger(periode(r))}</p>${sections(r).map(tableau).join('')}</body></html>`;
}

const enMarkdown = (titre, r) => [`# ${titre}`, periode(r), ...sections(r).map(({ titre: nom, colonnes, lignes }) => [
  `## ${nom}`, '', `| ${colonnes.join(' | ')} |`, `|${colonnes.map(() => '---').join('|')}|`, ...lignes.map((l) => `| ${l.map(barrer).join(' | ')} |`)].join('\n'))].join('\n\n');

const periode = (r) => `Au ${jour(r.jour)}, cycle du ${jour(r.synthese.debut)} au ${jour(r.synthese.fin)}${r.fige ? ' (photo à cette date)' : ''}`;

/** Une cellule CSV : jamais lue comme une formule par un tableur, guillemets doublés. */
const cellule = (valeur) => {
  const texte = String(valeur ?? '');
  return `"${(/^[=+\-@\t\r]/.test(texte) && !/^-?\d+(,\d+)?$/.test(texte) ? `'${texte}` : texte).replace(/"/g, '""')}"`;
};
const nombreCsv = (cents) => (cents === null || cents === undefined ? '' : `${cents < 0 ? '-' : ''}${String(Math.abs(cents)).padStart(3, '0').replace(/(\d{2})$/, ',$1')}`);

function enCsv(r) {
  const natures = Object.fromEntries(listePartage('partageNature').map(({ code, libelle }) => [code, libelle]));
  const entete = ['Date prévue', 'Date de paiement', 'Libellé', 'Nature', 'État', 'Montant', 'Poste', 'Payé par', 'Projet', 'Lot'];
  const lignes = r.mouvements.map((m) => [m.datePrevue, m.datePaiement, m.libelle, natures[m.nature], ETATS_DU_FLUX[m.etat], nombreCsv(m.montantCents), m.posteNom, m.payeur ?? 'Pot commun', m.projetTitre, m.lotNom]);
  return `\ufeff${[entete, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`;
}

export function createExports(suivi, vues) {
  return async (ctx, query, format) => {
    const r = await suivi.recapitulatif(ctx, query);
    const titre = `Récapitulatif de ${vues.foyer(ctx).foyer.nom}`;
    const [type, corps] = format === 'html' ? ['text/html; charset=utf-8', enHtml(titre, r)] : format === 'md' ? ['text/markdown; charset=utf-8', enMarkdown(titre, r)] : ['text/csv; charset=utf-8', enCsv(r)];
    return { __download: `recapitulatif-famille-${r.jour}.${format}`, __type: type, __body: Buffer.from(corps, 'utf8') };
  };
}

/** Exporte le dossier complet d'un projet familial en Markdown (mêmes droits de visibilité que la fiche projet). */
export function createExportProjet(projetsVus, vues) {
  return (ctx, projetId) => {
    const vue = vues.ouvrir(ctx);
    if (!vue.tout) fail('FORBIDDEN', 'Cet export est réservé aux membres ayant accès au budget complet.');
    const d = projetsVus.lire(ctx, projetId);
    const nomFoyer = vues.foyer(ctx).foyer.nom;
    const p = d.projet;
    const c = p.chiffres ?? {};
    const blocs = [
      `# ${p.titre}`,
      `Foyer : ${nomFoyer} · Statut : ${p.statut}${p.debut ? ` · Du ${jour(p.debut)}` : ''}${p.fin ? ` au ${jour(p.fin)}` : ''}`,
    ];
    if (p.description) blocs.push(p.description);
    if (c.enveloppeCents !== undefined && c.enveloppeCents !== null) {
      blocs.push([
        '## Enveloppe du projet',
        '',
        '| Indicateur | Montant |',
        '|---|---|',
        `| Enveloppe | ${euro(c.enveloppeCents)} |`,
        `| Réglé | ${euro(c.regleCents)} |`,
        `| Engagé | ${euro(c.engageCents)} |`,
        `| Disponible à répartir | ${euro(c.disponibleCents)} |`,
      ].join('\n'));
    }
    if (d.participants.length) {
      blocs.push(['## Participants', '', ...d.participants.map((x) => `- ${x.nom}`)].join('\n'));
    }
    if (d.lots.length) {
      blocs.push([
        '## Lots budgétaires',
        '',
        '| Lot | Catégorie | Statut | Montant | Réglé |',
        '|---|---|---|---|---|',
        ...d.lots.map((l) => `| ${barrer(l.nom)} | ${barrer(l.categorie ?? '')} | ${l.statut} | ${euro(l.chiffres?.montantCents)} | ${euro(l.chiffres?.regleCents)} |`),
      ].join('\n'));
    }
    if (d.sujets.length) {
      blocs.push([
        '## Votes et décisions',
        '',
        '| Sujet | Statut | Participation | Option retenue / en tête |',
        '|---|---|---|---|',
        ...d.sujets.map((s) => {
          const gagnant = s.options.find((o) => o.id === s.gagnantId)?.titre ?? '—';
          return `| ${barrer(s.titre)} | ${s.statut} | ${s.ontVote}/${s.votants} | ${barrer(gagnant)} |`;
        }),
      ].join('\n'));
    }
    if (d.jalons.length) {
      blocs.push([
        '## Étapes et tâches',
        '',
        '| Tâche | Échéance | Responsable | Statut | Coût |',
        '|---|---|---|---|---|',
        ...d.jalons.map((j) => `| ${barrer(j.titre)} | ${jour(j.jour)} | ${barrer(j.responsable ?? '')} | ${j.statut} | ${euro(j.coutCents)} |`),
      ].join('\n'));
    }
    const slug = String(p.titre || p.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'projet';
    return {
      __download: `projet-${slug}.md`,
      __type: 'text/markdown; charset=utf-8',
      __body: Buffer.from(blocs.join('\n\n') + '\n', 'utf8'),
    };
  };
}
