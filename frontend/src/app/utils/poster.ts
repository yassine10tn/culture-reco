/** Degrade de couleur deterministe a partir de l'id du film (pas d'images necessaires). */
export function posterGradient(id: number): string {
  const hue = (id * 47) % 360;
  return `linear-gradient(135deg, hsl(${hue} 70% 38%), hsl(${(hue + 70) % 360} 75% 18%))`;
}