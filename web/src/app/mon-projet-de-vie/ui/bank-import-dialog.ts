import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BankImportRelais } from './bank-import.relais';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

/** Dialogue d'import bancaire CSV / OFX pour Mon projet de vie (Présentation pure — Frontière #1 stricte). */
@Component({
  selector: 'bpm-bank-import-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BankImportRelais],
  imports: [FormsModule, TextePipe, CentsPipe, ShortDatePipe, Rjs2iamDirective],
  templateUrl: './bank-import-dialog.html',
  styleUrl: './bank-import-dialog.scss',
})
export class BpmBankImportDialog {
  readonly imported = output<string>();
  protected readonly relais = inject(BankImportRelais);

  open(): void {
    this.relais.ouvrir();
  }

  protected async confirmer(): Promise<void> {
    const message = await this.relais.importer();
    if (message) this.imported.emit(message);
  }
}
