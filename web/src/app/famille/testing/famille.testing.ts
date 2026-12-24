import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { ApiError } from '../../core/api-error';
import { FAMILLE_APPLICATION } from '../famille.application';
import { FamilleAcces, type Entree } from '../tampon/famille-acces';
import type { LecturesFamille } from '../tampon/famille-modeles';
import reponses from './reponses.json';

/** Les réponses du serveur, écrites par `npm run fixtures:web` : une copie neuve à chaque test. */
export const reponsesFamille = () => structuredClone(reponses) as unknown as LecturesFamille & Record<string, unknown>;

/** Les mêmes, lues par Dany, un enfant qui n'a que la synthèse : ses montants sont vides, et les demandes refusées manquent. */
export const reponsesEnfant = () => structuredClone(reponses.enfant) as unknown as LecturesFamille & Record<string, unknown>;

type Lire = (demande: string, entree?: Entree) => Promise<unknown>;
type Executer = (demande: string, entree: Entree, technique: { requestKey?: string; expectedRevision?: number }, contexte?: Entree) => Promise<unknown>;

/** Une porte CHUB de remplacement : elle rend les réponses enregistrées et note ce que l'écran lui demande. */
export function porteFamille(donnees = reponsesFamille()) {
  const lire = vi.fn<Lire>(async (demande) => donnees[demande]);
  return {
    donnees, lire,
    apercevoir: vi.fn<Lire>(async (demande) => donnees[demande]),
    executer: vi.fn<Executer>(async () => ({ id: 'cree', projetId: 'fbp_nouveau' })),
    telecharger: vi.fn<Lire>(async () => undefined),
  };
}
/** La porte d'un enfant : une lecture que le serveur lui refuse est refusée ici aussi. */
export function porteEnfant() {
  const porte = porteFamille(reponsesEnfant());
  porte.lire.mockImplementation(async (demande) => {
    if (!porte.donnees[demande]) throw new ApiError(403, { code: 'FORBIDDEN', action: null, message: 'Les comptes détaillés du foyer ne te sont pas ouverts.' });
    return porte.donnees[demande];
  });
  return porte;
}
export type PorteFamille = ReturnType<typeof porteFamille>;

/** Ouvre une adresse de Budget Famille dans son cadre, avec les vraies routes de l'application. */
export async function ouvrirFamille(adresse: string, porte: PorteFamille = porteFamille()) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideRouter(FAMILLE_APPLICATION.routes), { provide: FamilleAcces, useValue: porte }] });
  const harnais = await RouterTestingHarness.create();
  const page = () => harnais.fixture.nativeElement as HTMLElement;
  /** Laisse l'écran se poser : un bloc chargé à la demande lance ses lectures après la page, on attend qu'aucune ne reste en cours. */
  const poser = async () => {
    for (let i = 0; i < 4; i++) { harnais.detectChanges(); await harnais.fixture.whenStable(); }
    harnais.detectChanges();
    await vi.waitFor(() => { harnais.detectChanges(); if (page().textContent?.includes('Chargement…')) throw new Error('Une lecture reste en cours.'); }, 4000);
  };
  /** Un écran se charge à la demande : on attend qu'il remplace le vide laissé par le cadre. */
  const charger = async (suite: string) => {
    await harnais.navigateByUrl(suite);
    await vi.waitFor(() => { harnais.detectChanges(); if (!page().querySelector('.astra-screen > :not(famille-lecture)')) throw new Error(`Écran absent : ${suite}`); }, 4000);
    await poser();
  };
  await charger(adresse);
  const boutons = (racine: ParentNode = page()) => [...racine.querySelectorAll<HTMLButtonElement>('button')];
  return {
    porte, page, poser, boutons,
    texte: () => (page().textContent ?? '').replace(/\s+/g, ' '),
    aller: charger,
    /** Clique le premier bouton dont le texte contient `nom`. Une fiche se lit après sa page : on attend son bouton au lieu de compter les tours. */
    cliquer: async (nom: string, racine?: ParentNode) => {
      const bouton = await vi.waitFor(() => {
        harnais.detectChanges();
        const trouve = boutons(racine).find((b) => (b.textContent + ' ' + (b.getAttribute('aria-label') ?? '')).includes(nom));
        if (!trouve) throw new Error(`Bouton « ${nom} » absent : ${boutons(racine).map((b) => b.textContent?.trim()).join(' | ')}`);
        return trouve;
      });
      bouton.click();
      await poser();
    },
    /** Remplit un champ ; s'il est dans une étape suivante de la fenêtre, on y passe d'abord. */
    saisir: async (cle: string, valeur: string | boolean) => {
      const suite = () => boutons(page().querySelector('form.fam-geste')!).find((b) => b.textContent?.trim() === 'Suivant');
      while (!page().querySelector(`form.fam-geste [name="${cle}"]`) && suite()) { suite()!.click(); await poser(); }
      const choix = page().querySelector<HTMLInputElement>(`form.fam-geste [type="radio"][name="${cle}"][value="${valeur}"]`);
      if (choix) { choix.checked = true; choix.dispatchEvent(new Event('change', { bubbles: true })); await poser(); return; }
      const champ = page().querySelector<HTMLInputElement>(`form.fam-geste [name="${cle}"]`)!;
      if (typeof valeur === 'boolean') champ.checked = valeur; else champ.value = valeur;
      champ.dispatchEvent(new Event(champ.tagName === 'SELECT' || champ.type === 'checkbox' ? 'change' : 'input', { bubbles: true }));
      await poser();
    },
    /** Valide la fenêtre ; `jusquAuBout` passe aussi les étapes qui restent. */
    valider: async (jusquAuBout = false) => {
      const formulaire = () => page().querySelector('form.fam-geste');
      const envoyer = async () => { formulaire()!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await poser(); };
      while (jusquAuBout && !page().querySelector('.fam-faute') && boutons(formulaire()!).some((b) => b.textContent?.trim() === 'Suivant')) await envoyer();
      await envoyer();
    },
  };
}
