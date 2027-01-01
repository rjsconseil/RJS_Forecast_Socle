import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CHUB_UI_COOKIE } from '../../../../chub/chub-context.service';
import { MpvAcces, ClosingJourney } from '../../tampon';
import { MpvCloturePage } from './mpv-cloture.page';
import { bilan, caps, checks, journey, overrun, point, targets } from '../../testing/cloture.testing';

describe('page Clôture du cycle', () => {
  let harness: RouterTestingHarness;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  const buttons = () => [...dom().querySelectorAll<HTMLButtonElement>('button')];
  const button = (start: string) => buttons().find((b) => b.textContent!.trim().startsWith(start))!;
  const texts = (selector: string, root: ParentNode = dom()) => [...root.querySelectorAll(selector)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());
  const section = (cls: string) => dom().querySelector(`.${cls}`)!;
  async function settle() {
    for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); }
    harness.detectChanges();
  }
  /** Ouvre la page ; elle s'ouvre repliée, `unfold` déplie toutes les sections. */
  async function open(j: ClosingJourney, { unfold = true } = {}) {
    api = {
      closingJourney: vi.fn().mockResolvedValue(j),
      bilan: vi.fn().mockResolvedValue(bilan),
      closingDecision: vi.fn().mockResolvedValue(j),
      settleOccurrence: vi.fn().mockResolvedValue({}),
      realizeOperation: vi.fn().mockResolvedValue({}),
      finalizeClosing: vi.fn().mockResolvedValue({ replayed: false, closure: { periodLabel: 'Novembre 2026', result: 1300 }, carriedCount: 1, deferredCount: 1, journey: j }),
      costCenters: vi.fn().mockResolvedValue([]),
      // Fenêtres « Régler le problème » : la fiche d'échéance, la carte de décision, le plafond du poste.
      line: vi.fn().mockRejectedValue(new Error('Fiche indisponible')),
      projectDetail: vi.fn().mockResolvedValue({ budget: { revision: 4, regime: true }, overruns: [overrun], requests: [] }),
      decideOverrun: vi.fn().mockResolvedValue({ notice: null }),
      spendingCaps: vi.fn().mockResolvedValue(caps),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'projet-de-vie/cloture', component: MpvCloturePage }]), { provide: MpvAcces, useValue: api }] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/projet-de-vie/cloture', MpvCloturePage);
    await settle();
    if (unfold) {
      button('Tout déplier').click();
      await settle();
    }
  }
  beforeEach(() => { sessionStorage.clear(); document.cookie = `${CHUB_UI_COOKIE}=; path=/; max-age=0`; });
  afterEach(() => { document.cookie = `${CHUB_UI_COOKIE}=; path=/; max-age=0`; });

  it('à l’ouverture : sections repliées (le compte rendu déplié), sans synthèse ; la clôture grisée tant qu’elle n’est pas débloquée', async () => {
    const scrolled: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) { scrolled.push(this.id); } as never;
    await open(journey(), { unfold: false });
    expect(texts('.closing-fold')).toEqual(['Déplier', 'Déplier', 'Clôturer le cycle']);
    expect(dom().querySelector<HTMLButtonElement>('.closing-open-close')!.disabled).toBe(true);
    expect(dom().querySelector('.closing-summary, .closing-tiles, .closing-ring')).toBeNull();
    expect(texts('.closing-section-head h2')).toEqual(['Finaliser les points ouverts', 'Cohérence du cycle', 'Résultat de Novembre 2026 et cycle suivant', 'Clôturer Novembre 2026 et lancer Décembre 2026']);
    expect(texts('.closing-section-n')).toEqual(['1', '2', '3', '4']);
    expect(dom().querySelector('.closing-steps')).toBeNull();
    expect(dom().querySelector('bpm-closing-resolution')).toBeNull();

    // 1. À valider : trois encadrés, puis une colonne par étape (faits / à faire).
    const path = section('closing-path');
    expect(texts('.kb-label', path)).toEqual(['Points à valider', 'Points clos', 'Points bloquants']);
    expect(texts('.kb-value', path)).toEqual(['2', '3', '0']);
    expect(texts('.kb-part', path)[0]).toBe('dont 1 urgent');
    expect(path.querySelector('.kb-part')!.getAttribute('data-tone')).toBe('n4');
    expect([...path.querySelectorAll('.kb-box')].map((b) => b.getAttribute('data-tone'))).toEqual(['n3', 'ok', 'ok']);
    expect(texts('.kb-box:last-child small', path)).toEqual(['Aucun point bloquant', 'la clôture n’attend que les points à valider']);
    expect(texts('.kt-head', path)).toEqual(['Entrées reçues', 'Charges réglées', 'Flux des projets', 'Décisions de financement']);
    expect(texts('.kt-cell b', path)).toEqual(['1 / 1', '2 / 3', '—', '0 / 1']);
    expect([...path.querySelectorAll('.kt-col')].map((c) => c.getAttribute('data-tone'))).toEqual(['ok', 'n4', 'neutral', 'n4']);

    // 2. Résultat puis cycle suivant, chiffres mis en valeur.
    const result = section('closing-result');
    // Compte rendu toujours déplié : le résultat d'abord, ce qu'il laisse au cycle suivant en dernier.
    const subs = texts('.closing-sub', result);
    expect(subs[0]).toBe('Le résultat');
    expect(subs.at(-1)).toBe('Ce que Novembre 2026 laisse à Décembre 2026');
    expect(result.querySelector('.closing-fold')).toBeNull();
    // Synthèse seulement : ni liste des faits marquants ni liste des reports, le détail est dans le bilan.
    expect(result.querySelector('.closing-highlights, .closing-impact-list, .closing-natures')).toBeNull();
    expect(texts('.kb-label', result)).toEqual(['Reçu', 'Dépensé', 'Résultat', 'Épargne', 'Solde prévu de Décembre 2026', 'Versé au patrimoine', 'Budget récurrent', 'Reports et décisions']);
    expect(texts('.kb-value', result)[2]).toMatch(/^\+1\s300,00\s€$/);
    expect([...result.querySelectorAll('.kb-box')].map((b) => b.getAttribute('data-tone'))).toEqual(['ok', 'n1', 'ok', 'ok', 'ok', 'ok', 'n1', 'n2']);

    // 3. Cohérence : bons, à voir, bloquants ; une colonne par contrôle.
    const coherence = section('closing-checks');
    expect(texts('.kb-value', coherence)).toEqual(['1 / 3', '1', '1']);
    expect([...coherence.querySelectorAll('.kt-col')].map((c) => c.getAttribute('data-tone'))).toEqual(['n4', 'ok', 'n2']);
    // Une seule ligne de colonnes : un texte trop long finit par « … », le texte complet reste au survol.
    expect([...coherence.querySelectorAll('.kt-head')].map((h) => h.getAttribute('title'))).toEqual(['Points du cycle traités', 'Données intègres', 'Plafonds respectés']);
    expect(coherence.querySelector('.kt-cell')!.getAttribute('title')).toBe('3 / 5 · bloque');
    // Les valeurs chiffrées ne sont jamais coupées, les textes peuvent finir par « … ».
    expect([...coherence.querySelectorAll('.kt-col')].map((c) => c.classList.contains('kt-figure'))).toEqual([true, false, false]);
    expect([...path.querySelectorAll('.kt-col')].map((c) => c.classList.contains('kt-figure'))).toEqual([true, true, false, true]);

    // 4. Clôture : ses encadrés et, en clôture, son bouton.
    expect(texts('.kb-label', section('closing-final'))).toEqual(['État de la clôture', 'Conditions restantes', 'Ce qui sera figé']);
    expect(button('Clôturer Novembre 2026 et lancer Décembre 2026')).toBeUndefined();

    // Une section se déplie par son bouton ; « Clôturer le cycle » reste grisé, même avec « Tout déplier ».
    coherence.querySelector<HTMLButtonElement>('.closing-fold')!.click();
    await settle();
    expect(scrolled).toEqual([]);
    expect(dom().querySelectorAll('.rs-card').length).toBe(2);
    button('Tout replier').click();
    await settle();
    expect(dom().querySelector('bpm-closing-resolution')).toBeNull();
  });

  it('points clos : les cinq plus récents d’abord, puis tous à la demande', async () => {
    const clos = Array.from({ length: 8 }, (_, i) => point(`p${i}`, `Achat ${i}`, { state: 'closed', status: 'settled', closedOn: `2026-11-0${i + 1}`, closedAt: `2026-11-0${i + 1}T08:00:00.000Z`, outcome: 'settled', outcomeLabel: 'Payée' }));
    await open(journey({ points: clos }));
    const noms = () => texts('.closing-closed .closing-item strong');
    expect(noms()).toEqual(['Achat 7', 'Achat 6', 'Achat 5', 'Achat 4', 'Achat 3']);
    button('Afficher les 8 points clos').click();
    await settle();
    expect(noms().length).toBe(8);
    expect(button('Afficher les 8 points clos')).toBeUndefined();
  });

  it('points ouverts : les cinq premiers de l’étape, puis tous à la demande', async () => {
    const noms = () => texts('.closing-step .closing-item strong');
    await open(journey({ points: Array.from({ length: 9 }, (_, i) => point(`p${i}`, `Achat ${i}`)) }));
    expect(noms()).toEqual(['Achat 0', 'Achat 1', 'Achat 2', 'Achat 3', 'Achat 4']);
    button('Afficher les 9 points ouverts').click();
    await settle();
    expect(noms().length).toBe(9);
    expect(button('Afficher les 9 points ouverts')).toBeUndefined();
  });

  it('points ouverts : un seul point de plus que la limite est montré, sans bouton', async () => {
    await open(journey({ points: Array.from({ length: 6 }, (_, i) => point(`p${i}`, `Achat ${i}`)) }));
    expect(texts('.closing-step .closing-item strong').length).toBe(6);
    expect(dom().querySelector('.closing-steps .closing-more')).toBeNull();
  });

  it('cycle en cours : pas d’action de clôture, chaque point se règle en fenêtre ou là où il se traite', async () => {
    await open(journey({
      phase: 'running', percent: 52, done: 12, total: 23, canClose: false, closing: null,
      lock: { enabled: true, active: false, from: null, message: null },
      closingMode: { active: false, message: null },
      days: { total: 30, elapsed: 23, left: 7 },
      counts: { total: 23, open: 10, closed: 12, deferred: 0, later: 1, inherited: 1 },
      points: [
        point('alim', 'Alimentation'),
        point('report', 'Plombier', { lineKind: 'operation', operationId: 'op_1', recurrenceId: null, status: 'pending', statusLabel: 'À venir', plannedDate: '2026-11-28', inheritedFrom: { periodKey: '2026-10', label: 'Octobre 2026', date: '2026-10-25' } }),
        point('loyer', 'Loyer', { state: 'closed', status: 'settled', closedAt: '2026-11-02T08:15:00.000Z', closedOn: '2026-11-02', outcome: 'settled', outcomeLabel: 'Payée le 2 nov. 2026', realizedCents: 70000 }),
      ],
      impacts: { ...journey().impacts!, capitalization: { resultCents: 130000, stockBefore: null, stockAfter: null, date: '2026-11-30', provisional: true }, deferred: { count: 0, incomeCents: 0, chargeCents: 0, intoNext: { count: 0, incomeCents: 0, chargeCents: 0 }, byCycle: [] }, opensEntries: false },
    }));
    expect(dom().querySelector('.closing-final-hint')!.textContent).toContain('se débloquera le');
    expect(dom().querySelector('.closing-lock.is-later')!.textContent).toContain('entrera en clôture');
    // 2 à valider dont 1 urgent : à surveiller ; aucun point bloquant.
    const path = section('closing-path');
    expect(texts('.kb-value', path)).toEqual(['2', '12', '0']);
    expect([...path.querySelectorAll('.kb-box')].map((b) => b.getAttribute('data-tone'))).toEqual(['n2', 'ok', 'ok']);
    expect(texts('.kb-box:first-child small', path)).toEqual(['à surveiller : 1 en retard ou du jour', '1 à venir d’ici le 30 nov.']);
    expect(texts('.kb-box:last-child small', path)).toEqual(['Aucun point bloquant', 'la clôture n’attend que les points à valider']);
    // Aucune action de clôture : chaque point renvoie là où il se traite.
    expect(button('Payée le')).toBeUndefined();
    expect(dom().querySelector('.closing-defer')).toBeNull();
    const where = [...dom().querySelectorAll<HTMLAnchorElement>('.closing-item .closing-where')];
    expect(where.map((a) => a.textContent!.trim())).toEqual(['Régler dans les échéances →', 'Régler dans les échéances →']);
    expect(where[0].getAttribute('href')).toBe('/programme/gestion/mouvements?ligne=alim');
    expect(texts('.closing-mark[data-mark="inherited"]')).toEqual(['Reporté de Octobre 2026']);
    expect(texts('.closing-closed .closing-item strong')).toEqual(['Loyer']);
    expect(dom().querySelector('.closing-closed .closing-mark[data-mark="closed"]')!.textContent).toContain('Clos le 2 nov.');
    expect(button('Clôturer Novembre 2026 et lancer')).toBeUndefined();
    expect(dom().querySelector<HTMLButtonElement>('.closing-open-close')!.disabled).toBe(true);
    expect(dom().querySelector('.closing-final-hint')!.textContent).toContain('La clôture se débloquera le');
    // « Régler le problème », à gauche du lien vers sa page, ouvre la fiche de l'échéance en fenêtre, sur cette page.
    const actions = dom().querySelector('.closing-item .closing-actions')!;
    expect([...actions.children].map((e) => e.textContent!.trim())).toEqual(['Régler le problème', 'Régler dans les échéances →']);
    actions.querySelector<HTMLButtonElement>('.closing-fix')!.click();
    await settle();
    expect(api['line']).toHaveBeenCalledWith('alim', undefined);
    expect(dom().querySelector('bpm-line-detail dialog')).not.toBeNull();
  });

  it('« Régler le problème » : la décision du projet se prend en fenêtre', async () => {
    const decision = point('overrun:ovr_1', 'Dépassement à autoriser · Cuisine', {
      kind: 'decision', group: 'decisions', lineId: null, lineKind: undefined, recurrenceId: null, status: 'awaiting', statusLabel: 'Décision du budget de vie attendue',
      plannedDate: '2026-11-10', plannedCents: 15000, detail: 'Cuisine', decisionKind: 'overrun', decisionId: 'ovr_1', project: { budgetId: 'bud_c', coreProjectId: 'prj_c', name: 'Cuisine' },
    });
    await open(journey({ points: [point('alim', 'Alimentation'), decision] }));

    // La décision : la carte du projet, avec ses gestes ; décidée, la fenêtre se ferme et la page le dit.
    const item = [...dom().querySelectorAll('.closing-item')].find((li) => li.textContent!.includes('Dépassement à autoriser'))!;
    expect([...item.querySelector('.closing-actions')!.children].slice(0, 2).map((e) => e.textContent!.trim())).toEqual(['Régler le problème', 'Accorder ou refuser dans les règlements des projets →']);
    item.querySelector<HTMLButtonElement>('.closing-fix')!.click();
    await settle();
    expect(api['projectDetail']).toHaveBeenCalledWith('prj_c');
    const card = dom().querySelector('bpm-closing-decision .bpm-overrun')!;
    expect(card.textContent).toContain('Règlement au-delà de l’enveloppe');
    [...card.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith('Autoriser'))!.click();
    await settle();
    expect(api['decideOverrun']).toHaveBeenCalledWith('ovr_1', 'approve', 2);
    expect(dom().querySelector('bpm-closing-decision')).toBeNull();
    expect(dom().textContent).toContain('Moyens supplémentaires autorisés');

  });

  it('en clôture : seuls les points ouverts se traitent, une échéance se revoit dans le cycle choisi', async () => {
    await open(journey());
    expect(dom().querySelector('.closing-lock[role="status"]')!.textContent).toContain('est en clôture : ses points sont figés');
    expect(dom().querySelector('.closing-final-hint')!.textContent).toContain('Encore : 1 charge à régler ou décider, 1 décision à prendre ou reporter.');
    expect(dom().querySelector('.closing-result')!.textContent).toContain('1 point reporté');

    button('Payée le').click();
    await settle();
    expect(api['settleOccurrence']).toHaveBeenCalledWith('rec_alim', { requestKey: expect.any(String), occurrenceDate: '2026-11-07', realizedDate: '2026-11-07' });

    // Une échéance : n'importe quel cycle à venir ; une décision : le cycle suivant seulement.
    const [lineSelect, decisionSelect] = [...dom().querySelectorAll<HTMLSelectElement>('.closing-defer select')];
    expect([...lineSelect.options].map((o) => o.textContent)).toEqual(['Décembre 2026', 'Janvier 2027', 'Février 2027']);
    expect([...decisionSelect.options].map((o) => o.textContent)).toEqual(['Décembre 2026']);
    lineSelect.value = '2027-02';
    dom().querySelectorAll<HTMLButtonElement>('.closing-defer button')[0].click();
    await settle();
    expect(api['closingDecision']).toHaveBeenCalledWith({ periodKey: '2026-11', defer: { pointId: 'alim', toPeriodKey: '2027-02' } });

    expect(button('Le compte correspond')).toBeUndefined();
    expect(api['finalizeClosing']).not.toHaveBeenCalled();
  });

  it('cohérence : chaque incohérence dit comment la résoudre, et ce que l’action a changé depuis le dernier passage', async () => {
    const at = new Date(2026, 10, 23, 14, 32).toISOString();
    sessionStorage.setItem('bpm.closing.visit.anonyme.2026-11', JSON.stringify({ at, open: ['loyer', 'alim'], checks: { caps: { state: 'warn', count: 2, done: 1 }, points: { state: 'fail', count: 1, done: 2 } } }));
    await open(journey());
    const cards = [...dom().querySelectorAll('.rs-card')];
    expect(cards.map((c) => c.getAttribute('data-tone'))).toEqual(['n4', 'n2']);
    expect(texts('.rs-problem')).toEqual(['2 points restent ouverts.', '1 poste dépasse son plafond.']);
    expect(texts('.rs-steps .rs-text', cards[0])).toEqual(['Validez chaque point ouvert dans « À valider ».', 'Réglez les échéances du cycle.']);
    expect(texts('.rs-go', cards[0])).toEqual(['Ouvrir sur cette page →', 'Y aller →']);
    expect(cards[0].querySelector<HTMLAnchorElement>('a.rs-go')!.getAttribute('href')).toBe('/programme/gestion/mouvements');
    expect(cards[0].querySelector<HTMLAnchorElement>('.rs-items a')!.getAttribute('href')).toBe('/programme/gestion/mouvements?ligne=alim');
    expect(cards[1].querySelector<HTMLAnchorElement>('.rs-items a')!.getAttribute('href')).toBe('/programme/gestion/plafonds/alimentation?period=2026-11');
    // Depuis le passage de 14 h 32 : un poste revenu sous son plafond, un point de plus de fait, Loyer clos.
    expect(texts('.rs-delta')).toEqual(['Avancée depuis votre passage de 14 h 32 : 1 de plus, encore 2 avant que ce contrôle soit bon.', '1 élément résolu depuis votre passage de 14 h 32 : il en reste 1.']);
    expect(texts('.closing-path .kb-box:nth-child(2) small')).toContain('+1 depuis votre passage de 14 h 32');
    expect(texts('.rs-ok li strong')).toEqual(['Données intègres']);
  });

  it('cohérence : « Régler le problème » ouvre, sur cette page, le formulaire de chaque étape et élément à corriger', async () => {
    await open(journey());
    dom().querySelectorAll('details.rs-items').forEach((d) => ((d as HTMLDetailsElement).open = true));
    const card = (key: string) => dom().querySelector(`#closing-check-${key}`)!;
    const acts = (key: string, sel: string) => [...card(key).querySelectorAll(sel)].map((a) => [...a.children].map((e) => e.textContent!.trim()).join(' | '));
    // Chaque lien vers une page de correction a, à sa gauche, sa fenêtre quand le site a le formulaire.
    expect(acts('points', '.rs-steps .rs-acts')).toEqual(['Ouvrir sur cette page →', 'Régler le problème | Y aller →']);
    expect(acts('points', '.rs-items .rs-acts')).toEqual(['Régler le problème | Corriger →']);
    expect(acts('caps', '.rs-steps .rs-acts')).toEqual(['Régler le problème | Y aller →']);
    expect(acts('caps', '.rs-items .rs-acts')).toEqual(['Régler le problème | Corriger →']);

    // L'échéance : sa fiche.
    card('points').querySelector<HTMLButtonElement>('.rs-items .rs-fix')!.click();
    await settle();
    expect(api['line']).toHaveBeenCalledWith('alim', undefined);
    dom().querySelector<HTMLButtonElement>('bpm-line-detail .modal-close')!.click();
    await settle();
    // Le poste au-delà de son plafond : la fenêtre du plafond, lue sur le cycle de la clôture.
    card('caps').querySelector<HTMLButtonElement>('.rs-items .rs-fix')!.click();
    await settle();
    expect(api['spendingCaps']).toHaveBeenCalledWith('2026-11');
    expect(dom().querySelector('bpm-cap-dialog')!.textContent).toContain('Alimentation');
    dom().querySelector<HTMLButtonElement>('bpm-cap-dialog .modal-close')!.click();
    await settle();
    expect(dom().querySelector('bpm-closing-cap')).toBeNull();
  });

  it('actions du cycle : une ligne qui se déplie, par catégorie, chaque action vers son objet', async () => {
    await open(journey());
    const line = dom().querySelector<HTMLDetailsElement>('.closing-actions-line')!;
    expect(line.open).toBe(false);
    expect(line.querySelector('summary')!.textContent!.replace(/\s+/g, ' ')).toContain('3 actions enregistrées depuis le 1 nov.');
    expect(texts('.jn-title strong')).toEqual(['Argent du quotidien', 'Plafonds et postes']);
    expect(texts('.jn-main > span')).toEqual(['Échéance réglée · Alimentation × 2', 'Plafonds des postes fixés · Plafonds des postes']);
    expect([...dom().querySelectorAll<HTMLAnchorElement>('.jn-open')].map((a) => a.getAttribute('href'))).toEqual(['/programme/gestion/mouvements?ligne=op_1', '/programme/gestion/mouvements?volet=plafonds']);
    expect(dom().querySelector('.jn-note')!.textContent).toContain('reconstituées depuis les données');
  });

  it('point reporté : il garde sa marque et le report se retire', async () => {
    await open(journey({ points: [point('alim', 'Alimentation', { state: 'deferred', deferTo: targets[2] })] }));
    expect(texts('.closing-mark[data-mark="deferred"]')).toEqual(['Non validé ici · à revoir en Février 2027']);
    button('Le garder dans Novembre 2026').click();
    await settle();
    expect(api['closingDecision']).toHaveBeenCalledWith({ periodKey: '2026-11', defer: { pointId: 'alim', toPeriodKey: null } });
  });

  it('un poste au-delà de son plafond est un fait marquant du cycle, pas une incohérence', async () => {
    const b = bilan.bilan as Record<string, unknown>;
    b['caps'] = { overCount: 1, overCents: 500, over: [{ level: 'Poste', ref: 'std:loisirs', label: 'Loisirs', capCents: 10000, paidCents: 10500, overCents: 500 }] };
    try {
      await open(journey({ checks: { ...checks, items: checks.items.filter((c) => c.key !== 'caps'), ok: 1, warn: 0, total: 2 } }));
      const facts = section('closing-result').querySelector('.closing-facts')!;
      expect(texts('h4', facts)).toEqual(['Faits marquants du cycle']);
      expect(texts('li', facts)).toEqual([expect.stringMatching(/^Poste « Loisirs » en dépassement de 5,00\s€ · plafond 100,00\s€$/)]);
      // Rien côté cohérence : aucune carte ni colonne de contrôle pour les plafonds.
      expect(texts('.closing-checks .kt-head')).not.toContain('Plafonds respectés');
    } finally {
      delete b['caps'];
    }
  });

  it('à 100 % : la clôture fige le bilan et lance le cycle suivant', async () => {
    await open(journey({
      percent: 100, done: 6, canClose: true, remaining: [],
      counts: { total: 6, open: 0, closed: 5, deferred: 1, later: 0, inherited: 0 },
      criteria: journey().criteria.map((c) => ({ ...c, done: c.total, state: c.total ? 'done' : 'none', remaining: null })),
      points: [point('loyer', 'Loyer', { state: 'closed', status: 'settled', statusLabel: 'Réglé', closedAt: '2026-11-02T08:15:00.000Z', closedOn: '2026-11-02', outcome: 'settled', outcomeLabel: 'Payée le 2 nov. 2026', realizedCents: 70000 })],
      checks: { ...checks, items: checks.items.map((c) => ({ ...c, state: 'ok' as const })), ok: 3, warn: 0, fail: 0, blocking: [] },
    }));
    expect(dom().querySelector<HTMLButtonElement>('.closing-open-close')!.disabled).toBe(false);
    expect(texts('.closing-path .kb-value')).toEqual(['0', '5', '0']);
    expect(texts('.closing-path .kb-box:last-child small')).toEqual(['Aucun point bloquant', 'la clôture n’attend que les points à valider']);
    const final = button('Clôturer Novembre 2026 et lancer Décembre 2026');
    expect(final.disabled).toBe(false);
    final.click();
    await settle();
    expect(api['finalizeClosing']).toHaveBeenCalledWith({ requestKey: expect.any(String), periodKey: '2026-11', expectedResultCents: 130000 });
  });

  it('cloisonne le repère de dernier passage (bpm.closing.visit.*) par CHUB', async () => {
    const atPrincipal = new Date(2026, 10, 23, 9, 15).toISOString();
    const atSandbox = new Date(2026, 10, 23, 16, 45).toISOString();
    sessionStorage.setItem('bpm.closing.visit.anonyme.2026-11', JSON.stringify({ at: atPrincipal, open: ['loyer'], checks: {} }));
    document.cookie = `${CHUB_UI_COOKIE}=sandbox; path=/`;

    await open(journey());
    // La visite mémorisée sur principal ne fuit pas vers sandbox.
    expect(texts('.closing-path .kb-box:nth-child(2) small')).not.toContain('+1 depuis votre passage de 9 h 15');
    // La sauvegarde de sortie écrit sous la clé préfixée sandbox sans altérer principal.
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('chub:sandbox:bpm.closing.visit.anonyme.2026-11')).toBeTruthy();
    expect(sessionStorage.getItem('bpm.closing.visit.anonyme.2026-11')).toContain(atPrincipal);

    // Avec un repère dédié sur sandbox, seule l'heure sandbox est affichée.
    TestBed.resetTestingModule();
    sessionStorage.setItem('chub:sandbox:bpm.closing.visit.anonyme.2026-11', JSON.stringify({ at: atSandbox, open: ['loyer', 'alim'], checks: {} }));
    await open(journey());
    expect(texts('.closing-path .kb-box:nth-child(2) small')).toContain('+1 depuis votre passage de 16 h 45');
  });
});
