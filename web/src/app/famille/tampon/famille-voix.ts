import { Injectable, computed, inject, signal, DestroyRef } from '@angular/core';

/**
 * Lire un texte à voix haute, pour qui ne lit pas encore, ou plus très bien. Seule une voix française installée sur l'appareil
 * sert : le texte n'est jamais envoyé ailleurs. Sans elle, `possible` reste faux et l'écran ne propose rien.
 */
@Injectable({ providedIn: 'root' })
export class FamilleVoix {
  private readonly synthese: SpeechSynthesis | undefined = globalThis.speechSynthesis;
  private readonly voix = signal<SpeechSynthesisVoice | null>(null);
  readonly possible = computed(() => this.voix() !== null);
  readonly parle = signal(false);

  constructor() {
    // Les voix arrivent parfois après l'ouverture de la page.
    const choisir = () => this.voix.set(this.synthese?.getVoices().find((v) => v.localService && v.lang.startsWith('fr')) ?? null);
    choisir();
    this.synthese?.addEventListener?.('voiceschanged', choisir);
    inject(DestroyRef).onDestroy(() => this.synthese?.removeEventListener?.('voiceschanged', choisir));
  }

  lire(texte: string): void {
    const voix = this.voix();
    if (!this.synthese || !voix) return;
    this.taire();
    const phrase = new SpeechSynthesisUtterance(texte);
    phrase.voice = voix;
    phrase.lang = voix.lang;
    phrase.rate = 0.95;
    phrase.onend = phrase.onerror = () => this.parle.set(false);
    this.parle.set(true);
    this.synthese.speak(phrase);
  }
  taire(): void { this.synthese?.cancel(); this.parle.set(false); }
}
