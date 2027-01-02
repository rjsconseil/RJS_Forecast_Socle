import { Component, DestroyRef, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ChubContextService } from '../../../chub/chub-context.service';
import { RecetteContext } from '../../../core/api.service';
import { TamponBrouillons } from '../tampon';

@Component({ template: '' })
class Form {
  label = signal('');
  amount = '';
  requestKey = 'initial';
  draft = inject(TamponBrouillons).fields(
    'test:revision-1',
    this,
    ['label', 'amount', 'requestKey'],
    inject(DestroyRef),
  );
}

describe('brouillons des formulaires BPM', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    TestBed.inject(RecetteContext).userId.set('user-A');
  });
  it('reprend les saisies et la clé de demande après un aller-retour de page', () => {
    const first = TestBed.createComponent(Form);
    first.componentInstance.label.set('Cuisine');
    first.componentInstance.amount = '120,50';
    first.componentInstance.requestKey = 'demande-stable';
    first.destroy();
    const next = TestBed.createComponent(Form);
    expect(next.componentInstance.draft.restored).toBe(true);
    expect(next.componentInstance.label()).toBe('Cuisine');
    expect(next.componentInstance.amount).toBe('120,50');
    expect(next.componentInstance.requestKey).toBe('demande-stable');
  });
  it('efface le brouillon enregistré ou annulé et ne le recrée pas à la destruction', () => {
    const first = TestBed.createComponent(Form);
    first.componentInstance.label.set('Ne pas reprendre');
    first.componentInstance.draft.save();
    first.componentInstance.draft.clear();
    first.destroy();
    expect(TestBed.createComponent(Form).componentInstance.draft.restored).toBe(false);
  });
  it('ne présente jamais les saisies d’un autre utilisateur', () => {
    const first = TestBed.createComponent(Form);
    first.componentInstance.label.set('Privé A');
    first.componentInstance.draft.save();
    TestBed.inject(RecetteContext).userId.set('user-B');
    first.componentInstance.label.set('Changement tardif');
    first.destroy();
    expect(TestBed.createComponent(Form).componentInstance.label()).toBe('');
    TestBed.inject(RecetteContext).userId.set('user-A');
    expect(TestBed.createComponent(Form).componentInstance.label()).toBe('Privé A');
  });
  it('détache un formulaire conservé sans réécrire son ancien contexte à la destruction', () => {
    const first = TestBed.createComponent(Form);
    first.componentInstance.label.set('Premier projet');
    first.componentInstance.draft.detach();
    first.componentInstance.label.set('Autre projet');
    first.destroy();
    expect(TestBed.createComponent(Form).componentInstance.label()).toBe('Premier projet');
  });
  it('cloisonne les brouillons entre principal et un CHUB secondaire et empêche toute fuite après bascule', () => {
    const chub = TestBed.inject(ChubContextService);
    const first = TestBed.createComponent(Form);
    first.componentInstance.label.set('Brouillon Principal');
    first.componentInstance.draft.save();
    expect(sessionStorage.getItem('rjsf-form:user-A:test:revision-1')).toContain('Brouillon Principal');

    // Bascule vers sandbox : un save tardif (ou destroy) de l'ancien composant ne doit rien écraser.
    chub.setChubId('sandbox');
    first.componentInstance.label.set('Écriture tardive');
    first.componentInstance.draft.save();
    first.destroy();

    const onSandbox = TestBed.createComponent(Form);
    expect(onSandbox.componentInstance.draft.restored).toBe(false);
    expect(onSandbox.componentInstance.label()).toBe('');
    onSandbox.componentInstance.label.set('Brouillon Sandbox');
    onSandbox.componentInstance.draft.save();
    expect(sessionStorage.getItem('chub:sandbox:rjsf-form:user-A:test:revision-1')).toContain('Brouillon Sandbox');
    onSandbox.destroy();

    // Retour sur principal : le brouillon d'origine est intact.
    chub.setChubId('principal');
    const backPrincipal = TestBed.createComponent(Form);
    expect(backPrincipal.componentInstance.draft.restored).toBe(true);
    expect(backPrincipal.componentInstance.label()).toBe('Brouillon Principal');
    backPrincipal.destroy();
  });
  it('ne lit et ne migre la clé historique bpm-form:* que sur le CHUB principal', () => {
    const chub = TestBed.inject(ChubContextService);
    sessionStorage.setItem('bpm-form:user-A:test:revision-1', JSON.stringify({ label: 'Hérité Principal', amount: '50', requestKey: 'k-leg' }));

    // Sur sandbox : la clé legacy du principal n'est ni lue ni supprimée.
    chub.setChubId('sandbox');
    const onSandbox = TestBed.createComponent(Form);
    expect(onSandbox.componentInstance.draft.restored).toBe(false);
    expect(onSandbox.componentInstance.label()).toBe('');
    onSandbox.componentInstance.label.set('Saisie Sandbox');
    onSandbox.componentInstance.draft.save();
    expect(sessionStorage.getItem('bpm-form:user-A:test:revision-1')).toContain('Hérité Principal');
    onSandbox.destroy();

    // Sur principal : la clé legacy est restaurée puis migrée vers rjsf-form:*.
    chub.setChubId('principal');
    const onPrincipal = TestBed.createComponent(Form);
    expect(onPrincipal.componentInstance.draft.restored).toBe(true);
    expect(onPrincipal.componentInstance.label()).toBe('Hérité Principal');
    onPrincipal.componentInstance.draft.save();
    expect(sessionStorage.getItem('bpm-form:user-A:test:revision-1')).toBeNull();
    expect(sessionStorage.getItem('rjsf-form:user-A:test:revision-1')).toContain('Hérité Principal');
    onPrincipal.destroy();
  });
});
