// Helpers DOM typés (Axe 3) : évitent les casts `$any($event.target)` dans les gabarits Angular.

export function inputValue<T extends string = string>(event: Event): T {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return target.value as T;
  }
  return '' as T;
}

export function inputChecked(event: Event): boolean {
  const target = event.target;
  return target instanceof HTMLInputElement ? target.checked : false;
}

export function detailsOpen(event: Event): boolean {
  const target = event.target;
  return target instanceof HTMLDetailsElement ? target.open : false;
}
