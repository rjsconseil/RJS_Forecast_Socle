import { Injectable, computed, inject } from '@angular/core';
import { MpvAcces, TamponContextePage } from '../tampon';
import { creerLectureTampon } from '../../../platform/tampon';

/** Relais Zone Tampon du flux d'ouverture d'opération par URL (`bpm-entry-flow`). */
@Injectable()
export class BpmEntryFlowRelais {
  private readonly ctx = inject(TamponContextePage);
  private readonly api = inject(MpvAcces);

  readonly id = computed(() => this.ctx.query().get('entry'));
  readonly line = creerLectureTampon(
    () => this.id(),
    (id) => (id && id !== 'new' ? this.api.line(id, this.ctx.period()) : Promise.resolve(null)),
  );

  close(clearOnClose: string[]) {
    const extra = Object.fromEntries(clearOnClose.map((name) => [name, null]));
    return this.ctx.setQuery({ ...extra, entry: null }, { replace: true });
  }
}
