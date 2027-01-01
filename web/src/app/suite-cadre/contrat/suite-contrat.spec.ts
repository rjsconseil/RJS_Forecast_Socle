import { describe, expect, it } from 'vitest';
import '../../platform/interfaces.gen';
import { CONNAISSANCE_SUITE } from '../../connaissance/connaissance.application';
import { EP_EXP_SUITE } from '../../exp/exp.application';
import { FORGE_SUITE } from '../../forge/forge.application';
import { PROGRAMME_SUITE } from '../../programme/programme.application';
import { TICKETING_SUITE } from '../../ticketing/ticketing.application';
import {
  SUITE_HUES,
  suiteAddress,
  suiteApplications,
  suiteDeclaration,
  suiteGroup,
  suiteHue,
  suiteNeighbours,
  suitePlace,
  suiteReportOrigin,
  suiteToolCard,
  suiteTools,
} from './suite-application';
import {
  SUITE_GENEALOGIE,
  SUITE_LIGNEES,
  SUITE_LIVRAISON_GENEALOGIE,
  SUITE_TABLES_PAR_PERSONNE,
  SUITE_TABLE_RESULTAT,
  suiteLienEntre,
  suiteLignee,
  suiteLigneeDe,
  suiteMembre,
  suiteMembreDe,
  suiteOrdreApplications,
  suiteParente,
  suiteRelationsDe,
  suiteTablePersonne,
} from './suite-genealogie';
import { suiteChoices } from './suite-display';
import { SUITE_DAYS, suiteState, suiteStateOptions, type SuiteStates } from './suite-states';

const OUTILS_OFFICIELS = ['OUT-MNT-01', 'OUT-MNT-02', 'OUT-MNT-03', 'OUT-MCO-01', 'OUT-MCO-02', 'OUT-MCO-03', 'OUT-SUP-01', 'OUT-SUP-02', 'OUT-SUP-03'];

describe('Poupées russes · les fiches', () => {
  it('la suite compte ses cinq applications, et chaque outil un nom et une adresse à lui', () => {
    expect(suiteApplications().map((application) => application.id).sort()).toEqual(['connaissance', 'exploitation', 'forge', 'programme', 'ticketing']);
    expect(FORGE_SUITE.genealogie).toBe('forge');
    expect(FORGE_SUITE.tone).toBe(PROGRAMME_SUITE.tone);
    const places = suiteApplications().flatMap((application) => suiteTools(application));
    const noms = places.map(({ tool }) => tool.id);
    const adresses = noms.map((id) => suiteAddress(id));
    expect(new Set(noms).size).toBe(noms.length);
    expect(new Set(adresses).size).toBe(noms.length);
    expect(adresses).not.toContain(null);
  });

  it('les neuf outils officiels ont chacun leur écran, dans une fiche ou sur la page du site qu’une famille montre', () => {
    const ici = suiteApplications().flatMap(suiteTools).flatMap(({ tool }) => tool.code ?? []);
    const ailleurs = suiteApplications().flatMap(({ families }) => families).flatMap((family) => family.linked ?? []).flatMap((tool) => tool.code ?? []);
    expect(new Set(ici).size).toBe(ici.length);
    expect([...new Set([...ici, ...ailleurs])].sort()).toEqual([...OUTILS_OFFICIELS].sort());
  });

  it('une adresse mène à sa famille et à son outil : accueil, page d’objet, ancienne adresse, paramètres', () => {
    expect(suitePlace(PROGRAMME_SUITE, '/programme')?.tool.id).toBe('programme-cockpit');
    expect(suitePlace(TICKETING_SUITE, '/ticketing/?q=1#bas')?.tool.id).toBe('ticketing-file');
    expect(suitePlace(CONNAISSANCE_SUITE, '/connaissance')?.tool.id).toBe('connaissance-espaces');
    expect(suitePlace(CONNAISSANCE_SUITE, '/connaissance/espaces/kbs_1')?.detail?.path).toBe('espaces/:id');
    expect(suitePlace(CONNAISSANCE_SUITE, '/connaissance/articles')?.tool.id).toBe('connaissance-articles');
    const fiche = suitePlace(PROGRAMME_SUITE, '/programme/projets/pjt_1');
    expect(fiche?.tool.id).toBe('programme-projets');
    expect(fiche?.detail?.path).toBe('projets/:id');
    expect(suitePlace(PROGRAMME_SUITE, '/programme/livrables')?.tool.id).toBe('programme-gouvernance');
    expect(suitePlace(EP_EXP_SUITE, '/exploitation/mco')?.family.ops).toBe('mco');
    expect(suitePlace(FORGE_SUITE, '/programme')).toBeNull();
    expect(suitePlace(PROGRAMME_SUITE, '/programme/inconnu')).toBeNull();
    expect(suitePlace(PROGRAMME_SUITE, '/programmes')).toBeNull();
  });

  it('un outil s’ouvre par son nom, seul ou sur un de ses objets', () => {
    expect(suiteAddress('programme-projets')).toBe('/programme/projets');
    expect(suiteAddress('programme-projets', 'a b')).toBe('/programme/projets/a%20b');
    expect(suiteAddress('ticketing-file', 'sans-page')).toBe('/ticketing');
    expect(suiteAddress('inconnu')).toBeNull();
  });

  it('une carte d’outil dit sa famille et sa teinte, même quand il est rangé ailleurs', () => {
    expect(suiteToolCard('programme-exploitation')).toMatchObject({ hue: SUITE_HUES.mco, icon: 'cycle' });
    expect(suiteToolCard('admin')).toMatchObject({ icon: 'ouvrir' });
    expect(suiteToolCard('inconnu')).toBeNull();
  });

  it('une famille peut avoir sa teinte, et ranger des outils sous un autre : même menu, mêmes onglets', () => {
    const outil = (id: string, under?: string) => ({ id, path: id, label: id, icon: 'cycle', help: id, under }) as never;
    const famille = { id: 'f', ops: 'mco', label: 'F', tools: [outil('a'), outil('b', 'a'), outil('c')] } as never as Parameters<typeof suiteGroup>[0];
    expect(suiteGroup(famille, famille.tools[1]).map((tool) => tool.id)).toEqual(['a', 'b']);
    expect(suiteGroup(famille, famille.tools[2]).map((tool) => tool.id)).toEqual(['c']);
    expect(suiteGroup(PROGRAMME_SUITE.families[0], PROGRAMME_SUITE.families[0].tools[0])).toBe(PROGRAMME_SUITE.families[0].tools);
    expect(suiteHue(famille)).toBe(SUITE_HUES.mco);
    expect(suiteHue({ ...famille, hue: 'quotidien' })).toBe('quotidien');
  });

  it('les voisins suivent l’ordre de la fiche et s’arrêtent aux deux bouts', () => {
    const outils = suiteTools(PROGRAMME_SUITE).map(({ tool }) => tool);
    expect(suiteNeighbours(PROGRAMME_SUITE, outils[0])).toEqual({ previous: null, next: outils[1] });
    expect(suiteNeighbours(PROGRAMME_SUITE, outils[outils.length - 1]).next).toBeNull();
    expect(suiteNeighbours(EP_EXP_SUITE, outils[0])).toEqual({ previous: null, next: null });
  });

  it('un signalement porte le code officiel de l’outil, sinon le nom de l’application', () => {
    expect(suiteReportOrigin(PROGRAMME_SUITE, suitePlace(PROGRAMME_SUITE, '/programme/exploitation')))
      .toEqual({ sourceOutil: 'OUT-MCO-03', famille: 'mco', composant: 'programme-exploitation' });
    expect(suiteReportOrigin(TICKETING_SUITE, suitePlace(TICKETING_SUITE, '/ticketing')))
      .toEqual({ sourceOutil: 'ticketing-forecast', famille: 'pilotage', composant: 'ticketing-file' });
    expect(suiteReportOrigin(PROGRAMME_SUITE, null)).toMatchObject({ sourceOutil: 'pilotage-programme', famille: 'pilotage' });
  });

  it('le menu, les pages d’objet et les anciennes adresses de la plateforme sont tirés de la fiche', () => {
    const { zone, routes, details, aliases } = suiteDeclaration(PROGRAMME_SUITE);
    expect(zone.sections.map((section) => section.id)).toEqual(PROGRAMME_SUITE.families.map((family) => family.id));
    expect(zone.sections.flatMap((section) => section.pages).map((page) => page.id)).toEqual(suiteTools(PROGRAMME_SUITE).map(({ tool }) => tool.id));
    const chemins = routes?.[0].children?.map((route) => route.path);
    expect(chemins).toEqual(expect.arrayContaining(['', 'projets', 'projets/:id', 'livrables', 'decisions']));
    const cheminsConnaissance = suiteDeclaration(CONNAISSANCE_SUITE).routes?.[0].children?.map((route) => route.path);
    expect(cheminsConnaissance).toEqual(expect.arrayContaining(['', 'espaces/:id', 'articles', 'kb']));
    expect(details?.[0].pattern.test('/programme/projets/pjt_1')).toBe(true);
    expect(details?.[0].pattern.test('/programme/projets')).toBe(false);
    expect(aliases).toMatchObject({ '/programme/livrables': '/programme/gouvernance', '/programme/decisions': '/programme/gouvernance' });
    expect(suiteDeclaration(CONNAISSANCE_SUITE).aliases).toMatchObject({ '/connaissance/kb': '/connaissance/articles' });
  });
});

describe('Poupées russes · les états', () => {
  it('un état se dit avec son mot et sa teinte ; une valeur inconnue se montre sans teinte ; une absence, par un tiret', () => {
    expect(suiteState(SUITE_DAYS, 'fail').tone).toBe('danger');
    expect(suiteState(SUITE_DAYS, 'fail').label).not.toBe('fail');
    expect(suiteState(SUITE_DAYS as SuiteStates, 'nouveau')).toEqual({ label: 'nouveau', tone: 'neutral' });
    expect(suiteState(SUITE_DAYS, null)).toEqual({ label: '—', tone: 'neutral' });
  });

  it('les choix d’un filtre disent les mêmes mots que les pastilles', () => {
    const choix = suiteChoices(suiteStateOptions(SUITE_DAYS));
    expect(choix).toHaveLength(4);
    for (const { value, label } of choix) expect(label).toBe(suiteState(SUITE_DAYS as SuiteStates, value).label);
    expect(suiteChoices(['P1', { value: 'x' }, { value: 'y', label: 'Y' }])).toEqual([
      { value: 'P1', label: 'P1' }, { value: 'x', label: 'x' }, { value: 'y', label: 'Y' },
    ]);
  });
});

describe('Poupées russes · la généalogie de la suite', () => {
  it('porte un objet-table par personne (niveau + prénom dans le nom et en attribut) et la table compilée', () => {
    const tables = Object.values(SUITE_TABLES_PAR_PERSONNE);
    expect(tables).toHaveLength(14);
    expect(SUITE_LIVRAISON_GENEALOGIE.totalPersonnes).toBe(14);
    expect(SUITE_TABLE_RESULTAT).toHaveLength(SUITE_LIVRAISON_GENEALOGIE.totalRelations);

    const idsRelations = new Set<string>();
    for (const table of tables) {
      expect(table.nomTable.startsWith(`N${table.niveau}_`)).toBe(true);
      for (const ligne of table.lignes) {
        expect(ligne.personneId).toBe(table.personneId);
        expect(ligne.niveau).toBe(table.niveau);
        expect(ligne.nomTable).toBe(table.nomTable);
        expect(idsRelations.has(ligne.relationId)).toBe(false);
        idsRelations.add(ligne.relationId);
      }
    }
    expect(idsRelations.size).toBe(SUITE_TABLE_RESULTAT.length);
    expect(suiteTablePersonne('N1_Programme')?.personneId).toBe('per_n1_programme');
    expect(suiteLienEntre('programme', 'interface-programme')).toBe('mere');
    expect(suiteLienEntre('interface-programme', 'programme')).toBe('fils_aine');
    expect(suiteLienEntre('sauvegarde', 'ticketing')).toBe('tante');
    expect(suiteLienEntre('ticketing', 'sauvegarde')).toBe('neveu_niece');
    expect(suiteLienEntre('sauvegarde', 'alertes')).toBe('demi_frere_soeur');
    expect(suiteRelationsDe('programme').length).toBeGreaterThanOrEqual(13);
  });

  it('déclare la fratrie de Programme et les neuf enfants des trois unions, tous féconds', () => {
    expect(SUITE_GENEALOGIE).toHaveLength(13);
    expect(SUITE_GENEALOGIE.every((m) => m.fecond)).toBe(true);
    const codes = SUITE_GENEALOGIE.map((m) => ('code' in m ? m.code : null)).filter(Boolean).sort();
    expect(codes).toEqual([...OUTILS_OFFICIELS].sort());
  });

  it('calcule les liens de parenté : parent, fratrie, tantes, enfants, nom de famille et air de famille', () => {
    const programme = suiteMembre('programme')!;
    const pProgramme = suiteParente(programme);
    expect(pProgramme.parent).toBeNull();
    expect(pProgramme.nomFamille).toBe('Forecast');
    expect(pProgramme.fratrie.map((m) => m.id)).toEqual(['ticketing', 'connaissance', 'forge']);
    expect(pProgramme.enfants).toHaveLength(9);

    const sauvegarde = suiteMembre('OUT-MCO-01')!;
    const pSauvegarde = suiteParente(sauvegarde);
    expect(pSauvegarde.parent?.id).toBe('programme');
    expect(pSauvegarde.nomFamille).toBe('Forecast-MCO');
    expect(pSauvegarde.air).toBe('chapelet');
    expect(pSauvegarde.fratrie.map((m) => m.id)).toEqual(['incidents', 'ordonnanceur']);
    expect(pSauvegarde.tantes.map((m) => m.id)).toEqual(['ticketing', 'connaissance', 'forge']);
  });

  it('donne à chaque écran son membre, sa lignée et son air de famille', () => {
    expect(suiteMembreDe(PROGRAMME_SUITE, suitePlace(PROGRAMME_SUITE, '/programme'))?.id).toBe('programme');
    expect(suiteLigneeDe(PROGRAMME_SUITE, suitePlace(PROGRAMME_SUITE, '/programme')).air).toBe('cadre');
    expect(suiteLigneeDe(PROGRAMME_SUITE, suitePlace(PROGRAMME_SUITE, '/programme/exploitation')).air).toBe('chapelet');
    expect(suiteLigneeDe(EP_EXP_SUITE, suitePlace(EP_EXP_SUITE, '/exploitation/installation')).air).toBe('colonne');
    expect(suiteLigneeDe(EP_EXP_SUITE, suitePlace(EP_EXP_SUITE, '/exploitation/supervision')).air).toBe('bandeau');
    expect(suiteLigneeDe(EP_EXP_SUITE, suitePlace(EP_EXP_SUITE, '/exploitation')).nomFamille).toBe('Forecast-Maintenance');
    expect(suiteLigneeDe(FORGE_SUITE, suitePlace(FORGE_SUITE, '/forge')).nomFamille).toBe('Forecast');
    expect(suiteLignee('supervision').teinte).toBe('patrimoine');
    expect(suiteLignee('maintenance').union).toBe(1);
    expect(suiteMembre(null)).toBeNull();
    expect(suiteOrdreApplications([EP_EXP_SUITE, FORGE_SUITE, TICKETING_SUITE, PROGRAMME_SUITE]).map((a) => a.id)).toEqual([
      'programme',
      'ticketing',
      'forge',
      'exploitation',
    ]);
    expect(SUITE_LIGNEES.mco.nomFamille).toBe('Forecast-MCO');
  });
});
