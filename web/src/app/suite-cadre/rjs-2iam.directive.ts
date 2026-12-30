import { Directive, input } from '@angular/core';

const SEQ_RE = /^[1-9][0-9]*$/;
const estSeqPositive = (v: string | null | undefined): boolean => Boolean(v && SEQ_RE.test(v.trim()));

export interface Rjs2iamActionResult {
  readonly protocol: '2IAM-FORECAST-1.0';
  readonly kind: 'back_action' | 'ui_navigation';
  readonly triggerUiId: string | null;
  readonly triggerSeq?: number | null;
  readonly targetUiId: string | null;
  readonly targetSeq?: number | null;
  readonly backendActionId?: string | null;
  readonly backendSeq?: number | null;
  readonly chubDemande?: string | null;
  readonly runId?: string | null;
  readonly status?: 'ok' | 'warning' | 'refused' | 'error';
  readonly resultCode?: string;
  readonly summary?: string;
  readonly startedAt?: string | null;
  readonly finishedAt?: string | null;
  readonly durationMs?: number | null;
}

/**
 * Directive Frontière #1 neutre pour 2IAM Forecast (`[rjs2iam]`) — Anneau 1 pur.
 *   - En mode séquence (`rjs2iam="46"`), expose `data-2iam-seq="46"`, `data-2iam-target-seq`, `data-2iam-backend-seq`
 *     et conserve `data-2iam-id` pour rétrocompatibilité DOM ;
 *   - Expose `data-2iam-attribut` aussi bien en mode séquence (depuis `attribut="..."`) qu'en mode ID complet (`AND...`),
 *     sans aucune logique métier dans le gabarit Angular.
 */
@Directive({
  selector: '[rjs2iam]',
  host: {
    '[attr.attribut]': 'attribut()',
    '[attr.data-2iam-seq]': 'seqExtrait()',
    '[attr.data-2iam-id]': 'rjs2iam()',
    '[attr.data-2iam-attribut]': 'attributExtrait()',
    '[attr.data-2iam-kind]': 'rjs2iamKind()',
    '[attr.data-2iam-target]': 'rjs2iamTarget()',
    '[attr.data-2iam-target-seq]': 'targetSeqExtrait()',
    '[attr.data-2iam-backend]': 'rjs2iamBackend()',
    '[attr.data-2iam-backend-seq]': 'backendSeqExtrait()',
    '[attr.data-2iam-status]': 'rjs2iamResult()?.status ?? null',
    '[attr.data-2iam-run-id]': 'rjs2iamResult()?.runId ?? null',
  },
})
export class Rjs2iamDirective {
  readonly rjs2iam = input.required<string>();
  readonly attribut = input<string | null>(null);
  readonly rjs2iamKind = input<'ui_navigation' | 'back_action' | 'ui_field'>('ui_navigation');
  readonly rjs2iamTarget = input<string | null>(null);
  readonly rjs2iamBackend = input<string | null>(null);
  readonly rjs2iamResult = input<Rjs2iamActionResult | null>(null);

  seqExtrait(): string | null {
    const v = this.rjs2iam().trim();
    return estSeqPositive(v) ? v : null;
  }

  targetSeqExtrait(): string | null {
    const v = this.rjs2iamTarget()?.trim() ?? null;
    return estSeqPositive(v) ? v : null;
  }

  backendSeqExtrait(): string | null {
    const v = this.rjs2iamBackend()?.trim() ?? null;
    return estSeqPositive(v) ? v : null;
  }

  attributExtrait(): string | null {
    const id = this.rjs2iam();
    const idx = id.indexOf('AND');
    if (idx >= 5) return id.slice(idx + 3) || null;
    return this.attribut()?.trim() || null;
  }
}

/**
 * Directive de taggage du statut de sortie Front-Office (`[rjs2iamStatusFor]`) — Anneau 1 pur.
 * Relie explicitement une zone de résultat affichée sur l'interface au numéro de séquence (`data-2iam-status-seq`)
 * ou à l'identifiant UI déclencheur (`data-2iam-status-for`), au `backendActionId` appelé et au `runId` Back-Office.
 */
@Directive({
  selector: '[rjs2iamStatusFor]',
  host: {
    '[attr.data-2iam-status-seq]': 'statusSeqExtrait()',
    '[attr.data-2iam-status-for]': 'rjs2iamStatusFor()',
    '[attr.data-2iam-target]': 'rjs2iamResult()?.targetUiId ?? null',
    '[attr.data-2iam-backend]': 'rjs2iamResult()?.backendActionId ?? null',
    '[attr.data-2iam-run-id]': 'rjs2iamResult()?.runId ?? null',
    '[attr.data-2iam-status]': 'rjs2iamResult()?.status ?? null',
    '[attr.data-2iam-result-code]': 'rjs2iamResult()?.resultCode ?? null',
  },
})
export class Rjs2iamStatusForDirective {
  readonly rjs2iamStatusFor = input.required<string>();
  readonly rjs2iamResult = input<Rjs2iamActionResult | null>(null);

  statusSeqExtrait(): string | null {
    const v = this.rjs2iamStatusFor().trim();
    return estSeqPositive(v) ? v : null;
  }
}
