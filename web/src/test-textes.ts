// Les tests de composants ne démarrent pas l'initialiseur HTTP de l'application.
import { chargerOriginaux } from './app/core/textes';

await chargerOriginaux();
