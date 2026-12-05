import { DecimalPipe, registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoPipe, TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmService } from '@shared/components/confirm-dialog/confirm-dialog';
import { ModalDialog } from '@shared/components/modal-dialog/modal-dialog';
import { Toaster } from '@shared/components/toast/toast';
import { MedicationStockBar } from '../../components/medication-stock-bar/medication-stock-bar';
import { MedicationGateway } from '../../domain/gateways/medication.gateway';
import { PatientGateway } from '../../domain/gateways/patient.gateway';
import { PrescriptionGateway } from '../../domain/gateways/prescription.gateway';
import { Medication } from '../../domain/models/medication.model';
import { Medications } from './medications';

registerLocaleData(localeFr);

// 0,1/jour depuis le 6 août, vu le 16 septembre 2026 : 41 prises → 4,1 consommés, 15,9 restants.
const MEDICATION: Medication = {
  id: 'm1',
  prescriptionId: null,
  patientId: 'pat1',
  name: 'Vitamine D',
  type: 'gouttes',
  dosage: '1 goutte',
  quantity: 20,
  dailyRate: 0.1,
  startDate: '2026-08-06',
  alertDaysBefore: 7,
  skipDays: [],
};

function render(): HTMLElement {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: {
          fr: {
            medical: {
              medication: {
                stockUnits: '{{remaining}} / {{total}} unités',
                consumedUnits: '{{value}} unités',
              },
            },
          },
        },
        translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        preloadLangs: true,
      }),
    ],
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: MedicationGateway, useValue: { getAll: () => of([MEDICATION]) } },
      { provide: PatientGateway, useValue: { getAll: () => of([]) } },
      { provide: PrescriptionGateway, useValue: { getAll: () => of([]) } },
      { provide: Toaster, useValue: { success: vi.fn(), error: vi.fn() } },
      { provide: ConfirmService, useValue: { delete: () => Promise.resolve(false) } },
    ],
  });
  // Seules les cartes nous intéressent : les formulaires des modales ne sont pas montés.
  TestBed.overrideComponent(Medications, {
    set: {
      imports: [DecimalPipe, TranslocoPipe, MedicationStockBar, ModalDialog],
      schemas: [NO_ERRORS_SCHEMA],
    },
  });
  const fixture = TestBed.createComponent(Medications);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Medications (rendu des cartes)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 16, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('dose décimale : stock et consommation affichés avec la virgule française, sans bruit flottant', () => {
    const text = render().textContent ?? '';

    expect(text).toContain('15,9 / 20 unités');
    expect(text).toContain('4,1 unités');
    expect(text).not.toMatch(/\d\.\d/);
  });
});
