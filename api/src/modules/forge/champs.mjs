// Champs propres à Forge Forecast & 2IAM Forecast (les champs socle `code`, `nom`, `description` existent déjà).
const s = (nom, description) => ({ nom, description });

export const champs = {};

export const saisies = {
  jambe: s('Jambe cible', 'Jambe d’hébergement de l’application (jambe2 Exploitation active).'),
  lignesService: s('Lignes de Service (1:1 N2)', 'Liste des lignes de service portées chacune par un module N2 métier unique.'),
  codeLigne: s('Code Ligne de Service', 'Identifiant technique court de la ligne de service au sein de l’application N3.'),
  moduleN2: s('Module N2 métier unique', 'Identifiant du module N2 exclusif qui matérialise la Ligne de Service.'),
  transverses: s('Modules N2 transverses consommés', 'Liste déclarative des N2 transverses utilisés par le module N2 de la ligne.'),
  genererCode: s('Générer les fichiers code', 'Active l’écriture des squelettes ESM N2/N3 en plus des manifestes déclaratifs JSON.'),
  triggerUiId: s('Identifiant UI déclencheur 2IAM', 'Identifiant unique de l’élément d’interface ayant déclenché l’action.'),
  backendActionId: s('Identifiant Back-Office 2IAM', 'Clé canonique de l’élément Back-Office appelé (ex. N2FAP41ANDBACK_CREER_APP).'),
  runId: s('Identifiant d’exécution 2IAM', 'Clé unique d’une exécution précise dans le journal Back-Office.'),
  actorType: s('Type d’acteur 2IAM', 'Origine de l’action enregistrée dans le journal 2IAM (humain, ia, mode ou systeme).'),
  appCode: s('Code application 2IAM', 'Code de l’application N3 ciblée par un manuel ou une requête 2IAM.'),
  espaceNommage: s('Espace de nommage 2IAM', 'Deux premiers digits de l’identifiant 2IAM : N3 ou N2.'),
  trigramme: s('Trigramme module 2IAM', 'Trois lettres majuscules identifiant le module (ex. BDG, FRG, FAP, FID).'),
  attribut2iam: s('Attribut cible après AND', 'Seconde partie d’un identifiant en AND correspondant à l’attribut nommé attribut dans le code.'),
  statutId: s('Statut d’identifiant 2IAM', 'État de cycle de vie de l’identifiant : actif, deprecie ou desactive.'),
  synchroniseJson: s('Synchronisé dans le pool JSON', 'Booléen base (0/false à la création → 1/true après extraction réussie vers le pool JSON serveur).'),
  multiInstancesActif: s('Mode multi-instances CHUB actif', 'Indique si CHUB est autorisé à lancer plusieurs instances ou cellules dédiées.'),
  jambe1NbInstances: s('Nombre d’instances CHUB Jambe 1', 'Nombre d’instances CHUB dédiées aux applications DSI sur la Jambe 1 (1 à 32).'),
  jambe2NbInstances: s('Nombre d’instances CHUB Jambe 2', 'Nombre d’instances CHUB dédiées à la suite d’exploitation et Forge sur la Jambe 2 (1 à 32).'),
  cellules: s('Cellules CHUB dédiées', 'Liste des lots cellulaires d’utilisateurs (1 000 / 10 000 / 100 000) avec port TCP et variable PostgreSQL dédiée.'),
  modeLivraison: s('Mode de livraison Jambe 1', 'Livraison demo (3 apps de démonstration) ou nue (socle DSI sans application N3).'),
  enteteCible: s('En-tête HTTP de ciblage CHUB', 'Nom de l’en-tête HTTP utilisé par le dispatcheur Bi-CHUB pour aiguiller une requête.'),
  ordonnanceurMcoActif: s('Ordonnanceur MCO actif', 'Active ou suspend l’exécution périodique des tâches MCO sur la Jambe 2.'),
  amont: s('Amont paramètre CHUB', 'Source émettrice ou configuratrice d’un paramètre transitant par CHUB.'),
  aval: s('Aval paramètre CHUB', 'Destination ou étage inférieur vers lequel CHUB route le paramètre.'),
};
