/** L'adresse de la page de configuration d'un module : `object-management` → `/admin/ObjectManagement`. */
export const adresseDuModule = (id: string): string => '/admin/' + id.split('-').map((mot) => mot.charAt(0).toUpperCase() + mot.slice(1)).join('');
