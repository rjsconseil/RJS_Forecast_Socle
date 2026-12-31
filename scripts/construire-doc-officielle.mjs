#!/usr/bin/env node
// Compilateur PDF générique du corpus RJS Forecast (`docs/Documentation_Officielle/99_Sources/<cle>`).
// Réutilise en lecture seule les moteurs typographiques (`texte.mjs`), CSS (`style.css`) et géométriques
// de la Documentation Officielle sans modifier les fichiers scellés sous `99_Sources/outils/`.
//
// Usage :
//   node scripts/construire-doc-officielle.mjs <cle> [--sans-pdf] [--html <dossier>]
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const DOC_OFFICIELLE = path.join(RACINE, 'docs/Documentation_Officielle');
const SOURCES_ROOT = path.join(DOC_OFFICIELLE, '99_Sources');
const OUTILS_OFFICIELS = path.join(SOURCES_ROOT, 'outils');

const { ancre, code, enLigne, lireChapitre, suivi, typographie, versHtml } = await import(
  pathToFileURL(path.join(OUTILS_OFFICIELS, 'texte.mjs')).href
);

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const POLICES = pathToFileURL(path.join(RACINE, 'web/node_modules')).href;

const police = (famille, fichier, graisse, style = 'normal') => {
  // Sans ses polices, Chrome en prend d'autres sans le dire : la fabrique s'arrête plutôt que de changer l'allure du document.
  if (!existsSync(path.join(RACINE, 'web/node_modules', fichier))) throw new Error(`Police introuvable : web/node_modules/${fichier}. Lancer « npm ci » dans web/, puis reconstruire.`);
  return `@font-face{font-family:'${famille}';font-style:${style};font-weight:${graisse};src:url('${POLICES}/${fichier}') format('woff2');}`;
};
const POLICES_CSS = [
  police('Newsreader', '@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2', '200 800'),
  police('Newsreader', '@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2', '200 800', 'italic'),
  ...[400, 500, 600, 700].map((g) => police('Inter', `@fontsource/inter/files/inter-latin-${g}-normal.woff2`, g)),
  ...[400, 500, 600].map((g) => police('IBM Plex Mono', `@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-${g}-normal.woff2`, g)),
].join('\n');

const css = (t) => `"${t.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const parLettre = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

function autresPlans() {
  const plans = new Map();
  if (existsSync(SOURCES_ROOT)) {
    for (const d of readdirSync(SOURCES_ROOT)) {
      const f = path.join(SOURCES_ROOT, d, 'plan.json');
      if (existsSync(f)) {
        try {
          const p = JSON.parse(readFileSync(f, 'utf8'));
          if (p?.code) plans.set(p.code, p);
        } catch {}
      }
    }
  }
  return plans;
}

async function composer(dossier, pages) {
  const fiche = (await import(`${pathToFileURL(path.join(dossier, 'document.mjs')).href}?t=${Date.now()}`)).default;
  const schemas = {};
  for (const f of fiche.schemas ?? []) {
    const cible = existsSync(path.join(dossier, f)) ? path.join(dossier, f) : path.join(SOURCES_ROOT, 'schemas', f);
    Object.assign(schemas, (await import(`${pathToFileURL(cible).href}?t=${Date.now()}`)).default(fiche));
  }

  let numero = 0;
  const parties = fiche.parties.map((partie) => ({
    ...partie,
    chapitres: partie.chapitres.map((c, k) => {
      const { tete, corps } = lireChapitre(readFileSync(path.join(dossier, `${c}.md`), 'utf8'));
      if (!partie.hors) numero += 1;
      const rang = partie.annexes ? String.fromCharCode(65 + k) : partie.hors ? null : numero;
      return { ...tete, fichier: c, id: `ch-${c}`, rang, texte: corps, sections: [] };
    }),
  }));
  const parNumero = new Map(parties.flatMap((p) => p.chapitres).filter((c) => typeof c.rang === 'number').map((c) => [c.rang, c.id]));

  const figures = [];
  const branchements = [];
  const renvois = [];
  const index = new Map();
  let chapitre = /** @type {any} */ (null);
  let lieu = '';
  let lieuId = '';
  suivi.chapitre = (n) => parNumero.get(n) ?? null;
  suivi.renvoi = (doc, num) => renvois.push({ doc, num, ici: lieu });

  const PIECE_DEFAUT = /^(?:[MmFf]_|2M_|EP_|REG_|SY_|PRG_|PROC_|FUNC_|TRIG_|CHUB\.|N[23][A-Z]{3})\w*(?<!_)$/;
  const aUnIndex = parties.some((p) => p.chapitres.some((c) => c.texte.includes('{{liste: index}}')));
  const pieceRe = fiche.pieceRegex ?? (aUnIndex ? PIECE_DEFAUT : null);
  suivi.piece = pieceRe
    ? (nom) => {
      if (!chapitre || chapitre.sansIndex || !pieceRe.test(nom)) return null;
      const vues = index.get(nom) ?? index.set(nom, new Map()).get(nom);
      if (vues.has(lieuId)) return null;
      const id = `ix-${index.size}-${vues.size}-${ancre(nom)}`;
      vues.set(lieuId, { id, num: lieu });
      return id;
    }
    : null;

  const motFigure = fiche.motFigure || 'Figure';
  const motChapitre = fiche.motChapitre || 'Chapitre';
  const employes = new Set();
  const figure = (nom, legende) => {
    if (!schemas[nom]) throw new Error(`${fiche.cle} : schéma « ${nom} » absent.`);
    employes.add(nom);
    const s = schemas[nom]();
    const n = figures.length + 1;
    const [titre, ...suite] = legende.split(' :: ');
    figures.push({ n, nom, titre, id: `fig-${nom}`, chapitre: chapitre?.rang });
    return `<figure id="fig-${nom}" data-figure="${nom}">${typeof s === 'string' ? s : s.html()}<figcaption><b>${motFigure} ${n}.</b> <strong>${enLigne(titre)}</strong>${suite.length ? ` ${enLigne(suite.join(' '))}` : ''}</figcaption></figure>`;
  };

  const page = (id) => pages?.get(id) ?? '';
  const directive = (nom) => {
    if (nom === 'figures') {
      return `<div class="t-figures">${figures.map((f) => `<a class="t-ligne" href="#${f.id}"><i>${f.n}</i><em>${enLigne(f.titre)}</em><span></span><b>${page(f.id)}</b></a>`).join('')}</div>`;
    }
    if (nom === 'branchements') {
      if (!branchements.length) return '<p>Ce document n’en contient aucun.</p>';
      return `<table class="col-3"><thead><tr><th>Section</th><th>Passage</th><th class="fin">Page</th></tr></thead><tbody>${branchements.map((b) => `<tr><td>${b.num}</td><td><a href="#${b.id}">${enLigne(b.titre)}</a></td><td class="fin">${page(b.id)}</td></tr>`).join('')}</tbody></table>`;
    }
    if (nom === 'index') {
      const noms = [...index.keys()].sort((a, b) => parLettre.compare(a, b));
      const garde = suivi.piece;
      suivi.piece = null;
      const lignes = noms.map((n) => {
        const vues = [...index.get(n).values()];
        const parPage = new Map();
        for (const v of vues) {
          const p = page(v.id) || v.num;
          if (!parPage.has(p)) parPage.set(p, v.id);
        }
        return `<div>${code(n)}<span>${[...parPage].map(([p, id]) => `<a href="#${id}">${p}</a>`).join(', ')}</span></div>`;
      }).join('');
      const reperes = pages ? '' : `<p style="display:none"></p>${[...index.values()].flatMap((v) => [...v.values()]).map((v) => `<a href="#${v.id}"></a>`).join('')}`;
      suivi.piece = garde;
      return `<div class="index">${lignes}</div>${reperes}`;
    }
    throw new Error(`Directive inconnue : ${nom}`);
  };

  const corps = [];
  const regles = [];
  const sommaire = [];
  const titres = [];
  const outils = (prefixe, numeroter) => ({
    figure,
    directive,
    prefixe,
    section: ({ niveau, texte, id }) => {
      if (niveau !== 2 || !numeroter) return '';
      const num = `${chapitre.rang}.${chapitre.sections.length + 1}`;
      chapitre.sections.push({ num, titre: texte, id });
      titres.push({ id });
      lieu = num;
      lieuId = id;
      return num;
    },
    encadre: ({ type, titre }) => {
      if (type !== 'branchement') return null;
      const id = `br-${branchements.length + 1}`;
      branchements.push({ id, titre, num: lieu });
      return id;
    },
  });

  for (const partie of parties) {
    if (partie.titre) {
      const id = `partie-${ancre(partie.titre)}`;
      titres.push({ id });
      const garde = suivi.piece;
      suivi.piece = null;
      const nomPartie = partie.rang ? `Partie ${partie.rang}` : '';
      corps.push(`<section class="partie" id="${id}"><div class="p-rang">${nomPartie}</div><h1>${typographie(partie.titre)}</h1><div class="p-texte">${versHtml(partie.texte, { figure })}</div>${partie.dessin ? `<div class="p-dessin">${partie.dessin()}</div>` : ''}<div class="p-liste">${partie.chapitres.map((c) => `<div><i>${c.rang ?? ''}</i><a href="#${c.id}">${typographie(c.titre)}</a></div>`).join('')}</div></section>`);
      suivi.piece = garde;
    }
    for (const c of partie.chapitres) {
      chapitre = c;
      c.sansIndex = Boolean(partie.annexes) || Boolean(partie.liminaire);
      lieu = String(c.rang ?? '');
      lieuId = c.id;
      titres.push({ id: c.id });
      const titreCourant = c.courant || c.titre;
      const courant = c.rang ? `${c.rang}. ${titreCourant}` : titreCourant;
      regles.push(`@page ${c.id} { @top-left { content: ${css(typographie(fiche.courant))}; font: 500 8.2pt 'Inter', sans-serif; color: #5b6779; } @top-right { content: ${css(typographie(courant))}; font: 400 8.2pt 'Inter', sans-serif; color: #5b6779; } @bottom-left { content: ${css(typographie(`${fiche.reference} · version ${fiche.version}`))}; font: 400 7.8pt 'Inter', sans-serif; color: #8a95a6; } @bottom-right { content: counter(page); font: 600 8.8pt 'Inter', sans-serif; color: ${fiche.couleurs.a}; } } #${c.id} { page: ${c.id}; }`);
      const bandeau = [
        c.image ? `<b>${fiche.etiquetteImage || 'Dans l’image'}</b><span>${enLigne(c.image)}</span>` : '',
        c.detail ? `<b>Explication complète</b><span>${enLigne(c.detail)}</span>` : '',
        c.pieces ? `<b>Pièces</b><span>${enLigne(c.pieces)}</span>` : '',
        c.origine ? `<b class="de-m">Origine</b><span>${enLigne(c.origine)}</span>` : '',
      ].filter(Boolean).join('');
      const surtitre = c.rang ? `<div class="ch-num">${partie.annexes ? 'Annexe' : motChapitre} ${c.rang}</div>` : '';
      const texte = versHtml(c.texte, outils(`${c.fichier}-`, typeof c.rang === 'number'));
      corps.push(`<section class="chapitre" id="${c.id}"><header class="ch-tete">${surtitre}<h1>${enLigne(c.titre)}</h1>${c.chapeau ? `<p class="chapeau">${enLigne(c.chapeau)}</p>` : ''}${bandeau ? `<div class="bandeau">${bandeau}</div>` : ''}</header>${texte}</section>`);
    }
  }
  chapitre = null;

  for (const partie of parties) {
    if (partie.titre) {
      sommaire.push(`<div class="s-partie">${typographie(partie.rang ? `Partie ${partie.rang} · ${partie.titre}` : partie.titre)}</div>`);
    }
    sommaire.push(`<div class="s-grille">${partie.chapitres.map((c) => `<div class="s-chapitre"><a class="s-titre-ch" href="#${c.id}"><i>${c.rang ?? ''}</i><em>${typographie(c.titre)}</em><b>${page(c.id)}</b></a>${c.sections.map((s) => `<a class="s-section" href="#${s.id}"><i>${s.num}</i><em>${enLigne(s.titre)}</em><b>${page(s.id)}</b></a>`).join('')}</div>`).join('')}</div>`);
  }

  const plans = autresPlans();
  const casses = renvois.filter((r) => {
    const p = plans.get(r.doc);
    return p && r.doc !== fiche.reference.slice(-5) && !p.chapitres.some((c) => String(c.n) === r.num || c.sections.some((s) => s.num === r.num));
  });
  const inutiles = Object.keys(schemas).filter((s) => !employes.has(s));
  const { a, fonce, fond, trait } = fiche.couleurs;
  const lignesFiche = (rows) => rows.map(([l, v]) => `<tr><td>${enLigne(l)}</td><td>${enLigne(v)}</td></tr>`).join('');
  const titrePerimetre = fiche.titrePerimetre || 'Ce qu’il décrit';
  const titreLies = fiche.titreLies || 'Documents liés';
  const ident = `<section class="fiche"><h2>Fiche du document</h2><table class="col-2">${lignesFiche(fiche.identite)}</table><h3>Objet</h3><p>${enLigne(fiche.objet)}</p><h3>À qui il s’adresse</h3><p>${enLigne(fiche.public)}</p><h3>${titrePerimetre}</h3><table class="col-2">${lignesFiche(fiche.perimetre)}</table><h3>Historique des versions</h3><table class="col-3"><thead><tr><th>Version</th><th>Date</th><th>Contenu</th></tr></thead><tbody>${fiche.historique.map((h) => `<tr>${h.map((x) => `<td>${enLigne(x)}</td>`).join('')}</tr>`).join('')}</tbody></table><h3>${titreLies}</h3><table class="col-2"><tbody>${lignesFiche(fiche.lies)}</tbody></table></section>`;
  const extraCss = `.partie h1 { font-size: 32pt; line-height: 1.08; top: 41mm; width: 158mm; } .partie .p-texte { top: 82mm; } .partie .p-dessin { top: 68mm; } table { width: 100%; font-size: 8.2pt; } table th { font-size: 7.9pt; } table td, table th { padding-right: 2mm; } table td:last-child, table th:last-child { padding-right: 0; } table code { font-size: 7.2pt; padding: .02em .14em; }`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${typographie(`${fiche.titre} · ${fiche.genre}`)}</title><style>${POLICES_CSS}\n${readFileSync(path.join(OUTILS_OFFICIELS, 'style.css'), 'utf8')}\n${extraCss}\n:root{--a:${a};--a-fonce:${fonce};--a-fond:${fond};--a-trait:${trait};}\n${regles.join('\n')}</style></head><body>
<section class="couverture"><div class="c-serie">${typographie(fiche.serie)}</div><div class="c-numero">${typographie(fiche.reference)}</div><div class="c-genre">${typographie(fiche.genre)}</div><h1${fiche.tailleTitre ? ` style="font-size:${fiche.tailleTitre}pt"` : ''}>${typographie(fiche.titre)}</h1><div class="c-sous">${enLigne(fiche.sousTitre)}</div><div class="c-dessin">${fiche.couverture()}</div><div class="c-pied"><span>${typographie(`Version ${fiche.version} · ${fiche.etat}`)}</span><span>${typographie(fiche.date)}</span></div></section>
${ident}
<nav class="sommaire"><h2 class="s-titre">Sommaire</h2>${sommaire.join('')}</nav>
${corps.join('\n')}</body></html>`;
  return { fiche, html, titres, figures, inutiles, parties, index, casses };
}

const CONTROLE = () => {
  const defauts = [];
  const recouvre = (a, b, m = 0) => a.left < b.right - m && a.right > b.left + m && a.top < b.bottom - m && a.bottom > b.top + m;
  for (const fig of document.querySelectorAll('figure, .c-dessin')) {
    const nom = fig.dataset.figure ?? 'couverture';
    const scene = fig.querySelector('.scene');
    if (!scene) continue;
    if (scene.offsetWidth > fig.clientWidth + 1) defauts.push(`${nom} : ${scene.offsetWidth} px de large pour ${fig.clientWidth}`);
    const boites = [...scene.querySelectorAll('.boite')];
    for (const b of boites) {
      const d = b.querySelector('.dedans');
      if (d.scrollHeight > b.clientHeight - 1 || d.scrollWidth > d.clientWidth + 1) {
        defauts.push(`${nom} : le texte déborde de « ${b.dataset.nom || b.textContent.slice(0, 30)} » (${d.scrollHeight}/${b.clientHeight})`);
      }
    }
    for (const z of scene.querySelectorAll('.zone')) {
      if (z.scrollHeight > z.clientHeight + 2) defauts.push(`${nom} : le texte déborde de la zone « ${z.textContent.slice(0, 30)} »`);
    }
    const cadre = scene.getBoundingClientRect();
    for (const e of [...boites, ...scene.querySelectorAll('.libre, .etiquette')]) {
      const r = e.getBoundingClientRect();
      if (r.left < cadre.left - 1 || r.right > cadre.right + 1 || r.top < cadre.top - 1 || r.bottom > cadre.bottom + 1) {
        defauts.push(`${nom} : « ${e.textContent.slice(0, 30)} » sort du schéma`);
      }
    }
    for (const e of scene.querySelectorAll('.etiquette')) {
      for (const b of boites) {
        if (recouvre(e.getBoundingClientRect(), b.getBoundingClientRect(), 1.5)) {
          defauts.push(`${nom} : l’étiquette « ${e.textContent} » touche « ${b.dataset.nom || b.textContent.slice(0, 24)} »`);
        }
      }
    }
    const libres = [...scene.querySelectorAll('.libre')];
    for (const t of libres) {
      const portee = document.createRange();
      portee.selectNodeContents(t);
      const r = portee.getBoundingClientRect();
      for (const b of boites) {
        if (!b.dataset.fond && recouvre(r, b.getBoundingClientRect(), 1.5)) {
          defauts.push(`${nom} : le texte « ${t.textContent.slice(0, 30)} » touche « ${b.dataset.nom || b.textContent.slice(0, 24)} »`);
        }
      }
      for (const u of libres) {
        if (u !== t && libres.indexOf(u) > libres.indexOf(t)) {
          const p = document.createRange();
          p.selectNodeContents(u);
          if (recouvre(r, p.getBoundingClientRect(), 1.5)) {
            defauts.push(`${nom} : « ${t.textContent.slice(0, 24)} » et « ${u.textContent.slice(0, 24)} » se touchent`);
          }
        }
      }
    }
    for (const f of scene.querySelectorAll('path.fl')) {
      const liees = (f.dataset.liees ?? '').split(' ');
      const n = f.getTotalLength();
      const vues = new Set();
      for (let i = 2; i < n - 2; i += 3) {
        const p = f.getPointAtLength(i);
        for (const b of boites) {
          const nomB = b.dataset.nom;
          if (vues.has(b)) continue;
          const x = b.offsetLeft;
          const y = b.offsetTop;
          if (p.x > x + 2 && p.x < x + b.offsetWidth - 2 && p.y > y + 2 && p.y < y + b.offsetHeight - 2) {
            vues.add(b);
            defauts.push(`${nom} : la flèche ${liees.join(' → ')} traverse « ${nomB || b.textContent.slice(0, 24)} »`);
          }
        }
      }
    }
  }
  for (const c of document.querySelectorAll('table, pre.bloc')) {
    if (c.scrollWidth > c.clientWidth + 2 || c.getBoundingClientRect().width > 629) {
      defauts.push(`tableau ou code trop large (${Math.round(c.getBoundingClientRect().width)} px) : ${c.textContent.slice(0, 40)}`);
    }
  }
  return defauts;
};

const FLOTTER = () => {
  const H = (249 * 96) / 25.4;
  document.body.style.width = '166mm';
  let deplacees = 0;
  let resserres = 0;
  const mesure = (e) => {
    const c = getComputedStyle(e);
    return { h: e.getBoundingClientRect().height, haut: parseFloat(c.marginTop) || 0, bas: parseFloat(c.marginBottom) || 0 };
  };
  const titre = (e) => /^H[234]$/.test(e.tagName);
  const insecable = (e) => e.matches('figure, aside, pre, .entier');
  for (const p of document.querySelectorAll('.chapitre > p')) {
    if (p.getBoundingClientRect().height <= 5.4 * parseFloat(getComputedStyle(p).lineHeight)) p.classList.add('entier');
  }
  const placer = (ch) => {
    const faites = new Set();
    let pages = 1;
    let y = 0;
    for (let tour = 0; tour < 40; tour += 1) {
      const enfants = [...ch.children];
      const m = enfants.map(mesure);
      pages = 1;
      y = 0;
      let bas = 0;
      let change = false;
      for (let i = 0; i < enfants.length && !change; i += 1) {
        const e = enfants[i];
        const avant = y === 0 ? 0 : Math.max(bas, m[i].haut);
        const besoin = titre(e)
          ? m[i].h + Math.max(m[i].bas, m[i + 1]?.haut ?? 0) + Math.min(m[i + 1]?.h ?? 0, insecable(enfants[i + 1] ?? e) ? 1e4 : 62)
          : insecable(e) ? m[i].h : Math.min(m[i].h, 52);
        if (y + avant + besoin > H) {
          const blanc = H - y;
          if (e.tagName === 'FIGURE' && !faites.has(e) && blanc > 46) {
            faites.add(e);
            let acquis = 0;
            let place = null;
            let fin = enfants.length;
            while (fin > i + 1 && enfants[fin - 1].tagName === 'ASIDE') fin -= 1;
            for (let j = i + 1; j < fin; j += 1) {
              const s = enfants[j];
              if (s.tagName === 'FIGURE') break;
              if (insecable(s) && acquis + m[j].h > blanc) break;
              acquis += m[j].h + m[j].haut * 0.5 + m[j].bas * 0.5;
              const annonce = /:\s*$/.test(s.textContent) && /^(UL|OL|TABLE|PRE)$/.test(enfants[j + 1]?.tagName ?? '');
              if (!titre(s) && !annonce) place = s;
              if (acquis >= blanc - 34 && place === s) break;
            }
            if (place) {
              place.after(e);
              deplacees += 1;
              change = true;
              break;
            }
          }
          pages += 1;
          y = m[i].h;
          bas = m[i].bas;
          continue;
        }
        y += avant + m[i].h;
        while (y > H) { y -= H; pages += 1; }
        bas = m[i].bas;
      }
      if (!change) break;
    }
    return { pages, plein: y / H };
  };
  for (const ch of document.querySelectorAll('.chapitre')) {
    const ordre = [...ch.children];
    const large = placer(ch);
    if (large.pages < 2 || large.plein > 0.24) continue;
    const avant = [...ch.children];
    for (const e of ordre) ch.append(e);
    ch.classList.add('serre');
    if (placer(ch).pages < large.pages) { resserres += 1; continue; }
    ch.classList.remove('serre');
    for (const e of avant) ch.append(e);
  }
  document.body.style.width = '';
  return { deplacees, resserres };
};

function pagesDesAncres(pdf) {
  const brut = pdf.toString('latin1');
  const objets = new Map();
  for (const m of brut.matchAll(/(?:^|\n)(\d+) 0 obj\s([\s\S]*?)endobj/g)) objets.set(m[1], m[2]);
  const objet = (n) => objets.get(String(n)) ?? '';
  const catalogue = objet(/\/Root (\d+) 0 R/.exec(brut)?.[1]);
  const ordre = [];
  const parcourir = (n) => {
    const o = objet(n);
    if (/\/Type\s*\/Pages/.test(o)) {
      for (const k of /\/Kids\s*\[([\s\S]*?)\]/.exec(o)[1].matchAll(/(\d+) 0 R/g)) parcourir(k[1]);
    } else ordre.push(n);
  };
  parcourir(/\/Pages (\d+) 0 R/.exec(catalogue)[1]);
  const rang = new Map(ordre.map((n, i) => [n, i + 1]));
  const out = new Map();
  const dests = /\/Dests (\d+) 0 R/.exec(catalogue)?.[1];
  for (const m of objet(dests).matchAll(/\/([^\s/[\]()<>]+)\s*\[(\d+) 0 R/g)) {
    out.set(m[1].replace(/#([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), rang.get(m[2]));
  }
  return { pages: out, total: ordre.length };
}

const args = process.argv.slice(2);
const cles = args.filter((a) => !a.startsWith('--'));
if (!cles.length) {
  console.error('Usage : node scripts/construire-doc-officielle.mjs <cle1> [cle2 ...] [--sans-pdf]');
  process.exit(1);
}
const sansPdf = args.includes('--sans-pdf');
const { chromium } = createRequire(path.join(RACINE, 'package.json'))('playwright-core');
const navigateur = await chromium.launch({ executablePath: CHROME });

try {
  for (const cle of cles) {
    const dossier = path.join(SOURCES_ROOT, cle);
    if (!existsSync(path.join(dossier, 'document.mjs'))) {
      console.error(`✖ Source introuvable : ${dossier}/document.mjs`);
      process.exitCode = 1;
      continue;
    }
    const travail = mkdtempSync(path.join(tmpdir(), `doc-${cle}-`));
    const onglet = await navigateur.newPage({ viewport: { width: 794, height: 1123 } });
    const ouvrir = async (html, nom) => {
      const f = path.join(travail, nom);
      writeFileSync(f, html);
      await onglet.goto(pathToFileURL(f).href);
      await onglet.evaluate(() => document.fonts.ready);
    };
    const imprimer = () => onglet.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
    const premier = await composer(dossier);
    await ouvrir(premier.html.replace('<body>', '<body style="width:166mm">'), 'controle.html');
    const defauts = await onglet.evaluate(CONTROLE);
    for (const r of premier.casses) defauts.push(`renvoi vers une section absente : ${r.doc} § ${r.num} (cité en ${r.ici})`);
    for (const d of defauts) console.error(`✖ [${cle}] ${d}`);
    if (premier.inutiles.length) console.log(`[${cle}] Schémas non employés : ${premier.inutiles.join(', ')}`);
    if (sansPdf) {
      await onglet.close();
      if (defauts.length) process.exitCode = 1;
      continue;
    }
    await ouvrir(premier.html, 'passage-1.html');
    await onglet.evaluate(FLOTTER);
    const { pages } = pagesDesAncres(await imprimer());
    const second = await composer(dossier, pages);
    await ouvrir(second.html, 'document.html');
    const { deplacees, resserres } = await onglet.evaluate(FLOTTER);
    const pdf = await imprimer();
    const fin = pagesDesAncres(pdf);
    const decales = second.titres.filter((t) => fin.pages.has(t.id) && pages.get(t.id) !== fin.pages.get(t.id));
    if (decales.length) console.error(`✖ [${cle}] sommaire décalé : ${decales.map((t) => t.id).join(', ')}`);
    const { fiche } = second;
    const destination = fiche.dossier ? path.join(DOC_OFFICIELLE, fiche.dossier) : DOC_OFFICIELLE;
    mkdirSync(destination, { recursive: true });
    const cheminPdf = path.join(destination, `${fiche.fichier}.pdf`);
    writeFileSync(cheminPdf, pdf);
    const p = (id) => pages.get(id) ?? null;
    writeFileSync(path.join(dossier, 'plan.json'), JSON.stringify({
      cle: fiche.cle,
      code: fiche.reference.slice(-5),
      reference: fiche.reference,
      titre: fiche.titre,
      genre: fiche.genre,
      version: fiche.version,
      date: fiche.date,
      fichier: `${fiche.fichier}.pdf`,
      pages: fin.total,
      chapitres: second.parties.flatMap((x) => x.chapitres.map((c) => ({
        n: c.rang,
        partie: x.rang ?? null,
        titre: c.titre,
        page: p(c.id),
        sections: c.sections.map((s) => ({ num: s.num, titre: s.titre, page: p(s.id) })),
      }))),
      figures: second.figures.map((f) => ({ n: f.n, titre: f.titre, chapitre: f.chapitre, page: p(f.id) })),
      index: Object.fromEntries([...second.index.entries()].map(([nom, vues]) => [
        nom,
        [...vues.values()].map((v) => ({ num: v.num, page: p(v.id) })),
      ])),
    }, null, 1) + '\n');
    console.log(`✓ ${path.relative(RACINE, cheminPdf)} : ${fin.total} p., ${second.figures.length} fig., ${(pdf.length / 1024 / 1024).toFixed(2)} Mo, ${defauts.length} défaut(s), ${deplacees} dépl., ${resserres} ress.`);
    if (defauts.length) process.exitCode = 1;
    await onglet.close();
  }
} finally {
  await navigateur.close();
}
