// NOTE DE VERSION, partie « famille » : qui naît dans la suite avec cette livraison. Le texte pour les lecteurs est dans
// CHANGELOG.md, sous le même titre. L'installation lit toutes les notes, dans l'ordre de leurs noms, et en tire les tables
// du schéma "Genealogie". Mode d'emploi : docs/socle/GENEALOGIE.md.
export default {
  titre: 'L’arbre de la suite devient un modèle de données',
  date: '2027-01-01',
  naissances: [
    // L'interface Programme : elle donne à toute sa descendance le cadre commun.
    { id: 'interface', prenom: 'Interface', nom: 'Forecast', genre: 'f' },

    // Sa fratrie, dans l'ordre d'affichage.
    { id: 'programme', prenom: 'Programme', nom: 'Forecast', genre: 'm', mere: 'interface', aine: true, application: 'programme', ecran: 'programme-cockpit' },
    { id: 'ticketing', prenom: 'Ticketing', nom: 'Forecast', genre: 'f', mere: 'interface', application: 'programme', ecran: 'programme-tickets' },
    { id: 'connaissance', prenom: 'Connaissance', nom: 'Forecast', genre: 'f', mere: 'interface', application: 'programme', ecran: 'programme-kb' },
    { id: 'forge', prenom: 'Forge', nom: 'Forecast', genre: 'f', mere: 'interface', application: 'forge', ecran: 'forge-catalogue' },

    // Les trois unions de Programme : chacune donne à ses enfants leur air de famille.
    { id: 'maintenance', prenom: 'Maintenance', nom: 'Forecast-Maintenance', genre: 'f', conjoint: 'programme', application: 'exp', ecran: 'exp-inventaire' },
    { id: 'mco', prenom: 'MCO', nom: 'Forecast-MCO', genre: 'f', conjoint: 'programme' },
    { id: 'supervision', prenom: 'Supervision', nom: 'Forecast-Supervision', genre: 'f', conjoint: 'programme' },

    // Leurs enfants.
    { id: 'installation', prenom: 'Installation', nom: 'Forecast-Maintenance', genre: 'f', mere: 'maintenance', pere: 'programme', application: 'exp', ecran: 'exp-installation', codeOutil: 'OUT-MNT-01' },
    { id: 'catalogue', prenom: 'Catalogue', nom: 'Forecast-Maintenance', genre: 'm', mere: 'maintenance', pere: 'programme', application: 'exp', ecran: 'exp-catalogue-n3', codeOutil: 'OUT-MNT-02' },
    { id: 'administration', prenom: 'Administration', nom: 'Forecast-Maintenance', genre: 'f', mere: 'maintenance', pere: 'programme', ecran: 'admin', codeOutil: 'OUT-MNT-03' },
    { id: 'sauvegarde', prenom: 'Sauvegarde', nom: 'Forecast-MCO', genre: 'f', mere: 'mco', pere: 'programme', application: 'exp', ecran: 'exp-mco', codeOutil: 'OUT-MCO-01' },
    { id: 'incidents', prenom: 'Incidents', nom: 'Forecast-MCO', genre: 'm', mere: 'mco', pere: 'programme', application: 'exp', ecran: 'exp-incidents', codeOutil: 'OUT-MCO-02' },
    { id: 'ordonnanceur', prenom: 'Ordonnanceur', nom: 'Forecast-MCO', genre: 'm', mere: 'mco', pere: 'programme', application: 'programme', ecran: 'programme-exploitation', codeOutil: 'OUT-MCO-03' },
    { id: 'alertes', prenom: 'Alertes', nom: 'Forecast-Supervision', genre: 'f', mere: 'supervision', pere: 'programme', application: 'exp', ecran: 'exp-supervision', codeOutil: 'OUT-SUP-01' },
    { id: 'disponibilite', prenom: 'Disponibilité', nom: 'Forecast-Supervision', genre: 'f', mere: 'supervision', pere: 'programme', application: 'exp', ecran: 'exp-disponibilite', codeOutil: 'OUT-SUP-02' },
    { id: 'performances', prenom: 'Performances', nom: 'Forecast-Supervision', genre: 'f', mere: 'supervision', pere: 'programme', application: 'exp', ecran: 'exp-performances', codeOutil: 'OUT-SUP-03' },
  ],
  // Ce qui change pour quelqu'un de déjà né : { id: 'ticketing', application: 'ticketing', ecran: 'ticketing-accueil' }.
  changements: [],
};
