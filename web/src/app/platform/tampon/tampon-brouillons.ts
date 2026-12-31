// Brouillons de présentation isolés par profil utilisateur — Zone Tampon neutre (`platform/tampon/`).
// Aucune écriture métier, aucun mélange de profils.
import { DestroyRef, inject, Injectable, isSignal, type WritableSignal } from '@angular/core';
import { ChubContextService } from '../../chub/chub-context.service';
import { RecetteContext } from '../../core/api.service';

export interface DraftHandle {
  restored: boolean;
  save(): void;
  clear(): void;
  detach(): void;
}

/** Brouillons de présentation par utilisateur : aucune écriture métier, aucun mélange de profils. */
@Injectable({ providedIn: 'root' })
export class TamponBrouillons {
  private readonly user = inject(RecetteContext).userId;
  private readonly chubContext = inject(ChubContextService);
  private readonly memory = new Map<string, unknown>();

  fields(
    scope: string,
    target: object,
    fields: readonly string[],
    destroy: DestroyRef,
  ): DraftHandle {
    const host = target as Record<string, unknown>;
    return this.connect(
      scope,
      () =>
        Object.fromEntries(
          fields.map((key) => [
            key,
            isSignal(host[key]) ? (host[key] as () => unknown)() : host[key],
          ]),
        ),
      (values) => {
        for (const key of fields)
          if (key in values) {
            if (isSignal(host[key])) (host[key] as WritableSignal<unknown>).set(values[key]);
            else host[key] = values[key];
          }
      },
      destroy,
    );
  }

  connect<T extends object>(
    scope: string,
    read: () => T,
    restore: (value: T) => void,
    destroy: DestroyRef,
  ): DraftHandle {
    if (destroy.destroyed) return { restored: false, save() {}, clear() {}, detach() {} };
    const owner = this.user();
    if (!owner) return { restored: false, save() {}, clear() {}, detach() {} };
    const chub = this.chubContext.chubId();
    const key = this.chubContext.storageKey(`rjsf-form:${owner ?? 'anonymous'}:${scope}`);
    const legacyKey = this.chubContext.isPrincipal() ? `bpm-form:${owner ?? 'anonymous'}:${scope}` : null;
    let active = true;
    let stored = this.memory.get(key) as T | undefined;
    try {
      const raw = sessionStorage.getItem(key) ?? (legacyKey ? sessionStorage.getItem(legacyKey) : null);
      stored ??= JSON.parse(raw ?? 'null') ?? undefined;
    } catch {
      /* mémoire seule */
    }
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) restore(stored);
    const handle: DraftHandle = {
      restored: !!stored,
      save: () => {
        if (!active || this.user() !== owner || this.chubContext.chubId() !== chub) return;
        const value = read();
        this.memory.set(key, structuredClone(value));
        try {
          sessionStorage.setItem(key, JSON.stringify(value));
          if (legacyKey) sessionStorage.removeItem(legacyKey);
        } catch {
          /* mémoire seule */
        }
      },
      clear: () => {
        active = false;
        this.memory.delete(key);
        try {
          sessionStorage.removeItem(key);
          if (legacyKey) sessionStorage.removeItem(legacyKey);
        } catch {
          /* mémoire seule */
        }
      },
      detach: () => { handle.save(); active = false; },
    };
    destroy.onDestroy(() => handle.save());
    return handle;
  }
}
