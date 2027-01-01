/** Adresse de base des écrans repris, dans Programme. À part du parcours : la fiche, chargée à l'ouverture du site, n'emploie que cela. */
export const MPV_BASE = '/programme/gestion';

export const mpvUrl = (slug: string): string => (slug ? MPV_BASE + '/' + slug : MPV_BASE);
