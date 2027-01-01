import { describe, expect, it } from 'vitest';
import '../../platform/interfaces.gen';
import { CONNAISSANCE_SUITE } from '../../connaissance/connaissance.application';
import { texteDuSite } from '../../core/textes';
import { MAINTENANCE_SUITE } from '../../exp/maintenance.application';
import { MCO_SUITE } from '../../exp/mco.application';
import { SUPERVISION_SUITE } from '../../exp/supervision.application';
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
  SUITE_GENEALOGIE, SUITE_LIGNEES, suiteAscendance, suiteAutonome, suiteLienEntre, suiteLigneeDe, suiteMembre, suiteMembreDe, suiteOrdreApplications, suiteParente, suitePlaceFamiliale,
} from './suite-genealogie';
import { suiteChoices } from './suite-display';
import { SUITE_DAYS, suiteState, suiteStateOptions, type SuiteStates } from './suite-states';

const OUTILS_OFFICIELS = ['OUT-MNT-01', 'OUT-MNT-02', 'OUT-MNT-03', 'OUT-MCO-01', 'OUT-MCO-02', 'OUT-MCO-03', 'OUT-SUP-01', 'OUT-SUP-02', 'OUT-SUP-03'];

describe('Poupées russes · les fiches', () => {
  it('chaque application est dans la suite, et chaque outil un nom et une adresse à lui', () => {
    expect(suiteApplications().map((application) => application.id)).toEqual(expect.arrayContaining(['maintenance', 'mco', 'supervision', 'forge', 'programme']));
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
    expect(suitePlace(MCO_SUITE, '/mco/sauvegarde')?.family.ops).toBe('mco');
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
    expect(suiteNeighbours(MCO_SUITE, outils[0])).toEqual({ previous: null, next: null });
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
  it('chaque lien a deux côtés, lus dans l’arbre de la base', () => {
    for (const moi of SUITE_GENEALOGIE) {
      expect(moi.table).toBe(`GEN_${moi.niveau}_${moi.parente}_${moi.id}`);
      expect(Object.keys(moi.relations)).toHaveLength(SUITE_GENEALOGIE.length - 1);
    }
    expect(suiteLienEntre('programme', 'interface')).toBe('mere');
    expect(suiteLienEntre('interface', 'programme')).toBe('enfant');
    expect(suiteLienEntre('sauvegarde', 'ticketing')).toBe('tante');
    expect(suiteLienEntre('ticketing', 'sauvegarde')).toBe('niece');
    expect(suiteLienEntre('sauvegarde', 'alertes')).toBe('demi_soeur');
    expect(suiteLienEntre('sauvegarde', 'inconnu')).toBeNull();
    expect(suiteMembre(null)).toBeNull();
  });

  it('chaque nom de famille a son allure, et chaque outil officiel sa personne', () => {
    expect([...new Set(SUITE_GENEALOGIE.map((m) => m.nom))].sort()).toEqual(Object.values(SUITE_LIGNEES).map((l) => l.nomFamille).sort());
    expect(SUITE_GENEALOGIE.flatMap((m) => m.code ?? []).sort()).toEqual([...OUTILS_OFFICIELS].sort());
  });

  it('dit les parents, la fratrie, les tantes et les enfants de quelqu’un', () => {
    const noms = (repere: string) => {
      const { parents, fratrie, tantes, enfants } = suiteParente(suiteMembre(repere)!);
      return [parents, fratrie, tantes, enfants].map((liste) => liste.map((m) => m.id));
    };
    expect(noms('programme').slice(0, 2)).toEqual([['interface'], ['ticketing', 'connaissance', 'forge']]);
    expect(noms('programme')[3]).toHaveLength(9);
    expect(noms('OUT-MCO-01')).toEqual([['programme', 'mco'], ['incidents', 'ordonnanceur'], ['ticketing', 'connaissance', 'forge'], []]);
    expect(suitePlaceFamiliale(suiteMembre('sauvegarde')!)).toBe(texteDuSite('libelle.suite.genealogie.parente.enfant', { parent: 'Programme' }));
    expect(suitePlaceFamiliale(suiteMembre('mco')!)).toBe(texteDuSite('libelle.suite.genealogie.lignee.mco'));
  });

  it('remonte d’une personne à la mère, et sait qui a son application', () => {
    expect(suiteAscendance(suiteMembre('supervision')!).map((m) => m.id)).toEqual(['interface', 'programme', 'supervision']);
    expect(suiteAscendance(suiteMembre('alertes')!).map((m) => m.id)).toEqual(['interface', 'programme', 'supervision', 'alertes']);
    expect(['mco', 'forge', 'sauvegarde', 'interface'].map((id) => suiteAutonome(suiteMembre(id)!))).toEqual([true, true, false, false]);
  });

  it('une adresse venue d’une autre application mène à l’outil, avec sa question', () => {
    const { routes, aliases } = suiteDeclaration(MCO_SUITE);
    expect(aliases).toMatchObject({ '/exploitation/incidents': '/mco/incidents' });
    expect(routes?.slice(1)).toContainEqual({ path: 'exploitation/incidents', pathMatch: 'full', redirectTo: 'mco/incidents' });
  });

  it('donne à chaque écran sa personne et son air de famille', () => {
    const air = (fiche: Parameters<typeof suiteMembreDe>[0], adresse: string) => suiteLigneeDe(fiche, suitePlace(fiche, adresse)).air;
    expect(suiteMembreDe(PROGRAMME_SUITE, suitePlace(PROGRAMME_SUITE, '/programme'))?.id).toBe('programme');
    expect(air(PROGRAMME_SUITE, '/programme')).toBe('cadre');
    expect(air(PROGRAMME_SUITE, '/programme/exploitation')).toBe('chapelet');
    expect(air(MAINTENANCE_SUITE, '/maintenance/installation')).toBe('colonne');
    expect(air(SUPERVISION_SUITE, '/supervision/alertes')).toBe('bandeau');
    expect(suiteLigneeDe(MCO_SUITE, suitePlace(MCO_SUITE, '/mco')).nomFamille).toBe('Forecast-MCO');
    expect(suiteLigneeDe(FORGE_SUITE, suitePlace(FORGE_SUITE, '/forge')).nomFamille).toBe('Forecast');
    expect(suiteOrdreApplications([SUPERVISION_SUITE, MCO_SUITE, FORGE_SUITE, TICKETING_SUITE, MAINTENANCE_SUITE, PROGRAMME_SUITE]).map((a) => a.id))
      .toEqual(['programme', 'ticketing', 'forge', 'maintenance', 'mco', 'supervision']);
  });
});
