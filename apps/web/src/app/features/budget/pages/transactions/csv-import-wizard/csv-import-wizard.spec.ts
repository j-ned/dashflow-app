import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { CsvImportWizard } from './csv-import-wizard';
import { AccountTransactionGateway } from '../../../domain/gateways/account-transaction.gateway';

describe('CsvImportWizard', () => {
  function make() {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {},
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideHttpClient(),
        { provide: AccountTransactionGateway, useValue: { createBatch: () => of([{}, {}]) } },
      ],
    });
    const fixture = TestBed.createComponent(CsvImportWizard);
    fixture.componentRef.setInput('accountId', 'a');
    fixture.componentRef.setInput('existing', []);
    return fixture;
  }

  it('toImport ne garde que les lignes cochées', () => {
    const fixture = make();
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      reviewRows: { set: (r: unknown[]) => void };
      toImport: () => unknown[];
    };
    cmp.reviewRows.set([
      {
        date: '2026-06-01',
        label: 'Courses',
        amount: 42.5,
        direction: 'expense',
        category: 'food',
        duplicate: false,
        selected: true,
      },
      {
        date: '2026-06-02',
        label: 'Dup',
        amount: 10,
        direction: 'expense',
        category: 'other',
        duplicate: true,
        selected: false,
      },
    ]);
    expect(cmp.toImport().length).toBe(1);
  });
});

describe('CsvImportWizard : relevé avec une ligne sans date', () => {
  it('passe à la vérification sans la ligne de solde et dit combien de lignes sont écartées', async () => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              'budget.transactions.import.preview': 'Aperçu',
              'budget.transactions.import.skipped': '{{count}} ligne(s) écartée(s)',
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideHttpClient(),
        { provide: AccountTransactionGateway, useValue: { createBatch: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(CsvImportWizard);
    fixture.componentRef.setInput('accountId', 'a');
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;

    const input = host.querySelector<HTMLInputElement>('#csv-import-file');
    if (!input) throw new Error('champ fichier absent');
    const csv = 'Date;Libellé;Montant\n01/06/2026;Courses;-42,50\n;Solde au 30/06;1234,56\n';
    Object.defineProperty(input, 'files', { value: [new File([csv], 'releve.csv')] });
    input.dispatchEvent(new Event('change'));

    const preview = await vi.waitFor(() => {
      fixture.detectChanges();
      const button = [...host.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Aperçu',
      );
      if (!button) throw new Error('étape 2 pas encore affichée');
      return button;
    });
    preview.click();
    await fixture.whenStable();

    expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(host.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      '1 ligne(s) écartée(s)',
    );
  });
});
