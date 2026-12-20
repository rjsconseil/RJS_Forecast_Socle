import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { BpmApi, BpmDrafts, BpmRefresh, newRequestKey } from '../../../platform/connexion';
import type { DraftHandle, GoalType, LifeGoal } from '../../../platform/connexion';
import { traduireErreurTampon } from '../../../platform/tampon';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { parseAmount } from '../../../core/format';

export interface GoalEditorError {
  readonly message: string;
  readonly isConflict: boolean;
  readonly field: string | null;
}

/** Relais Zone Tampon de l'éditeur d'objectif de projection (`bpm-goal-editor`). */
@Injectable()
export class BpmGoalEditorRelais {
  private readonly drafts = inject(BpmDrafts);
  private readonly destroy = inject(DestroyRef);
  private readonly bpm = inject(BpmApi);
  private readonly refresh = inject(BpmRefresh);

  draft?: DraftHandle;
  readonly label = signal('');
  readonly type = signal<GoalType>('achat');
  readonly date = signal('');
  readonly target = signal('');
  readonly busy = signal(false);
  readonly error = signal<GoalEditorError | null>(null);
  private readonly localErr = signal<{ field: string; message: string } | null>(null);
  private requestKey = newRequestKey('goal');

  init(g: LifeGoal | null): void {
    if (g) {
      this.label.set(g.label);
      this.type.set(g.type);
      this.date.set(g.date);
      this.target.set(String(g.targetTodayCents / 100).replace('.', ','));
    }
    this.draft = this.drafts.fields(`goal:${g?.id ?? 'new'}:${g?.revision ?? 0}`, this, ['label', 'type', 'date', 'target', 'requestKey'], this.destroy);
  }

  err(field: string): string | null {
    const l = this.localErr();
    if (l && l.field === field) return l.message;
    const e = this.error();
    return e && e.field === field ? e.message : null;
  }

  clearDraft(): void {
    this.draft?.clear();
  }

  async save(g: LifeGoal | null): Promise<string | null> {
    this.localErr.set(null);
    const amount = parseAmount(this.target());
    if (!this.label().trim()) { this.localErr.set({ field: 'label', message: texteDuSite('libelle.bpm.vision-goal-editor.libelle-obligatoire') }); return null; }
    if (!this.date()) { this.localErr.set({ field: 'date', message: texteDuSite('libelle.bpm.vision-goal-editor.date-obligatoire') }); return null; }
    if (typeof amount !== 'number' || amount <= 0) { this.localErr.set({ field: 'targetToday', message: texteDuSite('libelle.bpm.vision-goal-editor.montant-positif-attendu-en-euros') }); return null; }
    this.busy.set(true);
    this.error.set(null);
    const body = { label: this.label().trim(), type: this.type(), date: this.date(), targetToday: amount };
    try {
      if (g) {
        await this.bpm.updateGoal(g.id, { ...body, expectedRevision: g.revision });
        this.refresh.bump();
        this.draft?.clear();
        return `Objectif « ${body.label} » modifié.`;
      }
      const r = await this.bpm.createGoal({ ...body, requestKey: this.requestKey });
      this.refresh.bump();
      this.draft?.clear();
      return r.replayed
        ? texteDuSite('libelle.bpm.vision-goal-editor.objectif-libelle-deja-enregistre-demande-rejouee', { libelle: r.goal.label })
        : `Objectif « ${r.goal.label} » ajouté.`;
    } catch (e) {
      const t = traduireErreurTampon(e);
      this.error.set({ message: t.messageUtilisateur, isConflict: t.conflitVersion, field: t.diagnostic.champ ?? null });
      return null;
    } finally {
      this.busy.set(false);
    }
  }
}
