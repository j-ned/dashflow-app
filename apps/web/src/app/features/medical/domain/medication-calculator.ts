import { Medication, MedicationWithStock } from './models/medication.model';

function countActiveDays(from: Date, to: Date, skipDays: number[]): number {
  let count = 0;
  const cursor = new Date(from);
  while (cursor < to) {
    if (!skipDays.includes(cursor.getDay())) count++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

// `daily_rate` est un numeric(5,2) : on compte en centièmes d'unité pour que 0,1 × 41 vaille 4,1
// et que 1 − 10 × 0,1 tombe pile à 0 (sinon un jour de rupture en trop). Règle identique côté serveur.
const toHundredths = (units: number): number => Math.round(units * 100);

export function computeMedicationStock(med: Medication, now = new Date()): MedicationWithStock {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDate = new Date(med.startDate);
  const activeDaysPerWeek = 7 - med.skipDays.length;

  // Consumed since startDate (0 if start is in the future)
  const activeDaysSinceStart =
    startDate < today ? countActiveDays(startDate, today, med.skipDays) : 0;
  const quantityH = toHundredths(med.quantity);
  const dailyRateH = toHundredths(med.dailyRate);
  const consumedH = Math.min(quantityH, activeDaysSinceStart * dailyRateH);
  const remainingH = Math.max(0, quantityH - consumedH);

  // Projection depuis aujourd'hui, ou depuis le début du traitement s'il est à venir : un
  // traitement qui commence dans un mois ne peut pas être « à sec dans 3 jours ». Règle
  // identique côté serveur (medication-stock.ts).
  const runOutDate = new Date(startDate > today ? startDate : today);
  let daysRemaining = Math.round((runOutDate.getTime() - today.getTime()) / 86_400_000);
  let takeDaysRemaining = 0;

  if (dailyRateH > 0 && activeDaysPerWeek > 0 && remainingH > 0) {
    let stock = remainingH;
    while (stock > 0) {
      const dayOfWeek = runOutDate.getDay();
      if (!med.skipDays.includes(dayOfWeek)) {
        stock -= dailyRateH;
        takeDaysRemaining++;
      }
      daysRemaining++;
      if (stock > 0) {
        runOutDate.setDate(runOutDate.getDate() + 1);
      }
    }
  }

  const restDaysRemaining = Math.max(0, daysRemaining - takeDaysRemaining);

  return {
    ...med,
    consumedQuantity: consumedH / 100,
    remainingQuantity: remainingH / 100,
    daysRemaining,
    takeDaysRemaining,
    restDaysRemaining,
    estimatedRunOut: runOutDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    isLow: daysRemaining <= med.alertDaysBefore,
  };
}
