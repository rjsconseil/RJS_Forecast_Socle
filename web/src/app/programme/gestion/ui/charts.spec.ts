import { TestBed } from '@angular/core/testing';
import { BpmCapChart } from './charts';

describe('graphe des plafonds', () => {
  it('écrit la marge, le dépassement et l’absence de plafond, et remonte le poste choisi', () => {
    const f = TestBed.createComponent(BpmCapChart);
    f.componentRef.setInput('rows', [
      { key: 'a', label: 'Courses', paidCents: 20000, remainingCents: 10000, capCents: 40000 },
      { key: 'b', label: 'Loisirs', paidCents: 9000, remainingCents: 3000, capCents: 10000 },
      { key: 'c', label: 'Santé', paidCents: 500, remainingCents: 0, capCents: null },
    ]);
    const choisis: string[] = [];
    f.componentInstance.pick.subscribe((cle) => choisis.push(cle));
    f.detectChanges();
    const lignes = [...(f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.row')];
    expect(lignes.map((l) => l.querySelector('.margin')!.textContent!.trim().replace(/\s/g, ' '))).toEqual(['Marge 100,00 €', 'Dépassement 20,00 €', 'Sans plafond']);
    expect(lignes[2].querySelector('.cap')).toBeNull();
    lignes[1].click();
    expect(choisis).toEqual(['b']);
  });
});
