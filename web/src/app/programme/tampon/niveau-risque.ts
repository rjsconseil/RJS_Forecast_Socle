/** Le niveau d'un risque, avec les seuils de la base (probabilité × impact : critique dès 15, majeur dès 8). */
export function niveauRisque(probabilite: number, impact: number): 'low' | 'med' | 'high' {
  const score = (probabilite || 1) * (impact || 1);
  return score >= 15 ? 'high' : score >= 8 ? 'med' : 'low';
}
