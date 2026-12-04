/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
  ViewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, FormBuilder, Validators, FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { finalize } from 'rxjs';

/** Custom Services */
import { financialRestrictionError } from '../../shared/financial-restriction-error';
import { SavingsService } from '../../savings.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { Currency } from 'app/shared/models/general.model';
import { InputAmountComponent } from '../../../shared/input-amount/input-amount.component';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { MatCardTitle } from '@angular/material/card';

/**
 * Create savings account transactions component.
 */
@Component({
  selector: 'mifosx-savings-transactions',
  templateUrl: './savings-account-transactions.component.html',
  styleUrls: ['./savings-account-transactions.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    InputAmountComponent,
    MatSlideToggle,
    CdkTextareaAutosize,
    MatStepperModule,
    FaIconComponent,
    MatCardTitle
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SavingsAccountTransactionsComponent implements OnInit {
  @ViewChild('stepper') stepper: MatStepper;

  private formBuilder = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dateUtils = inject(Dates);
  private savingsService = inject(SavingsService);
  private settingsService = inject(SettingsService);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);
  financialError: string | null = null;

  /** Minimum Due Date allowed. */
  minDate = new Date(2000, 0, 1);
  /** Maximum Due Date allowed. */
  maxDate = new Date();
  /** Savings account transaction form. */
  savingAccountTransactionForm: FormGroup;
  /** savings account transaction payment options. */
  paymentTypeOptions: {
    id: number;
    name: string;
    description: string;
    isCashPayment: boolean;
    position: number;
  }[];
  /** Flag to enable payment details fields. */
  addPaymentDetailsFlag: Boolean = false;
  /** transaction type flag to render required UI */
  transactionType: { deposit: boolean; withdrawal: boolean } = { deposit: false, withdrawal: false };
  /** transaction command for submit request */
  transactionCommand: string;
  /** saving account's Id */
  savingAccountId: string;
  currency: Currency | null = null;
  /** Transaction response after submission */
  transactionResponse: any = null;
  /** Flag to track if transaction is being submitted */
  isSubmitting: boolean = false;

  get minimumTransactionAmount(): number {
    const decimalPlaces = Math.min(this.currency?.decimalPlaces ?? 6, 6);
    return 1 / Math.pow(10, decimalPlaces);
  }

  /**
   * Retrieves the Saving Account transaction template data from `resolve`.
   * @param {FormBuilder} formBuilder Form Builder.
   * @param {SavingsService} savingsService Savings Service.
   * @param {ActivatedRoute} route Activated Route.
   * @param {Dates} dateUtils Date Utils.
   * @param {Router} router Router for navigation.
   * @param {SettingsService} settingsService Settings Service
   */
  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data: { savingsAccountActionData: any }) => {
      this.paymentTypeOptions = data.savingsAccountActionData.paymentTypeOptions;
      if (data.savingsAccountActionData.currency) {
        this.currency = data.savingsAccountActionData.currency;
      }
    });
    this.transactionCommand = this.route.snapshot.params['name'].toLowerCase();
    this.transactionType[this.transactionCommand as 'deposit' | 'withdrawal'] = true;
    this.savingAccountId = this.route.snapshot.params['savingAccountId'];
  }

  /**
   * Creates the Saving account transaction form when component loads.
   */
  ngOnInit() {
    this.maxDate = this.settingsService.businessDate;
    this.createSavingAccountTransactionForm();
  }

  /**
   * Method to create the Saving Account Transaction Form.
   */
  createSavingAccountTransactionForm() {
    this.savingAccountTransactionForm = this.formBuilder.group({
      transactionDate: [
        this.settingsService.businessDate,
        Validators.required
      ],
      transactionAmount: [
        0,
        [
          Validators.required,
          Validators.min(this.minimumTransactionAmount)
        ]
      ],
      paymentTypeId: [
        '',
        Validators.required
      ],
      note: ['']
    });
  }

  /**
   * Method to add payment detail fields to the UI.
   */
  addPaymentDetails() {
    this.addPaymentDetailsFlag = !this.addPaymentDetailsFlag;
    if (this.addPaymentDetailsFlag) {
      this.savingAccountTransactionForm.addControl('accountNumber', new FormControl(''));
      this.savingAccountTransactionForm.addControl('checkNumber', new FormControl(''));
      this.savingAccountTransactionForm.addControl('routingCode', new FormControl(''));
      this.savingAccountTransactionForm.addControl('receiptNumber', new FormControl(''));
      this.savingAccountTransactionForm.addControl('bankNumber', new FormControl(''));
    } else {
      this.savingAccountTransactionForm.removeControl('accountNumber');
      this.savingAccountTransactionForm.removeControl('checkNumber');
      this.savingAccountTransactionForm.removeControl('routingCode');
      this.savingAccountTransactionForm.removeControl('receiptNumber');
      this.savingAccountTransactionForm.removeControl('bankNumber');
    }
  }

  /**
   * Method to proceed to confirmation step.
   */
  proceedToConfirmation() {
    if (this.savingAccountTransactionForm.valid) {
      this.stepper.next();
    }
  }

  /**
   * Method to go back to previous step.
   */
  goBack() {
    this.stepper.previous();
  }

  /**
   * Method to submit the transaction details after confirmation.
   */
  confirmTransaction() {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    this.financialError = null;
    const savingAccountTransactionFormData = this.savingAccountTransactionForm.value;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;
    const prevTransactionDate: Date = this.savingAccountTransactionForm.value.transactionDate;
    if (savingAccountTransactionFormData.transactionDate instanceof Date) {
      savingAccountTransactionFormData.transactionDate = this.dateUtils.formatDate(prevTransactionDate, dateFormat);
    }
    const data = {
      ...savingAccountTransactionFormData,
      dateFormat,
      locale
    };
    data['transactionAmount'] = data['transactionAmount'] * 1;
    this.savingsService
      .executeSavingsAccountTransactionsCommand(this.savingAccountId, this.transactionCommand, data)
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (res) => {
          this.transactionResponse = res;
          this.stepper.next();
        },
        error: (error) => {
          // The shared interceptor handles unknown failures. Keep known restrictions visible without retrying.
          this.financialError = financialRestrictionError(error);
        }
      });
  }

  /**
   * Method to navigate back to transactions list.
   */
  done() {
    this.router.navigate(['../../transactions'], { relativeTo: this.route });
  }

  /**
   * Method to get selected payment type name.
   */
  getPaymentTypeName(): string {
    const paymentTypeId = this.savingAccountTransactionForm.value.paymentTypeId;
    const paymentType = this.paymentTypeOptions.find((pt) => pt.id === paymentTypeId);
    return paymentType ? paymentType.name : '';
  }

  /**
   * Method to print transaction receipt.
   */
  printReceipt() {
    const formData = this.savingAccountTransactionForm.getRawValue();

    const paymentType = this.paymentTypeOptions?.find(
      (pt) => pt.id === Number(formData.paymentTypeId)
    );

    const transactionDate = formData.transactionDate instanceof Date
      ? this.dateUtils.formatDate(formData.transactionDate, this.settingsService.dateFormat)
      : formData.transactionDate;

    const escapeHtml = (value: any): string =>
      String(value ?? '').replace(/[&<>"']/g, (char) => {
        const entities: Record<string, string> = {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        };
        return entities[char];
      });

    // Format the amount nicely (e.g., 5,000.00)
    const formatAmount = (val: any) => {
      const num = Number(val);
      if (isNaN(num)) return val;
      return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Filter out raw API noise from the reference details
    const excludeKeys = ['resourceId', 'clientId', 'officeId', 'savingsId'];

    const responseRows = Object.entries(this.transactionResponse || {})
      .filter(([key, value]) =>
        value !== null &&
        typeof value !== 'object' &&
        !excludeKeys.includes(key)
      )
      .map(([key, value]) => {
        // Convert camelCase to Title Case (e.g. transactionRef -> Transaction Ref)
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
        return `
      <tr>
        <td class="label">${escapeHtml(label)}</td>
        <td class="value">${escapeHtml(value)}</td>
      </tr>
    `}).join('');

    const paymentDetails = [
      ['Account Number', formData.accountNumber],
      ['Cheque Number', formData.checkNumber],
      ['Routing Code', formData.routingCode],
      ['Receipt Number', formData.receiptNumber],
      ['Bank Number', formData.bankNumber]
    ]
      .filter(([, value]) => value)
      .map(([label, value]) => `
    <tr>
      <td class="label">${escapeHtml(label)}</td>
      <td class="value">${escapeHtml(value)}</td>
    </tr>
  `).join('');

    const receiptHtml = `
  <!DOCTYPE html>
  <html>
    <head>
      <title>Savings Transaction Receipt</title>
      <style>
        /* Removes browser headers and footers (URLs, dates, page numbers) */
        @page { margin: 0; }

        * {
          box-sizing: border-box;
        }

        body {
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          padding: 40px;
          color: #333;
          background: #fff;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .receipt-container {
          max-width: 600px;
          margin: 0 auto;
          border: 1px solid #e0e0e0;
          border-top: 6px solid #1a5fb4;
          padding: 40px;
          border-radius: 4px;
        }

        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 2px solid #f0f0f0;
          padding-bottom: 20px;
        }

        .header h2 {
          margin: 0;
          font-size: 24px;
          color: #111;
          letter-spacing: 0.5px;
        }

        .header .subtitle {
          margin: 5px 0 0;
          font-size: 14px;
          color: #666;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .amount-section {
          text-align: center;
          margin: 30px 0;
        }

        .amount-section .amount {
          font-size: 36px;
          font-weight: bold;
          color: #1a5fb4;
        }

        .amount-section .currency {
          font-size: 16px;
          color: #666;
          display: block;
          margin-bottom: 5px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 30px;
        }

        td {
          padding: 12px 0;
          border-bottom: 1px dashed #e0e0e0;
          font-size: 14px;
          vertical-align: top;
        }

        td.label {
          font-weight: 600;
          color: #555;
          width: 45%;
        }

        td.value {
          color: #111;
          text-align: right;
        }

        .section-title {
          font-size: 14px;
          text-transform: uppercase;
          color: #888;
          letter-spacing: 1px;
          margin: 30px 0 10px;
          border-bottom: 1px solid #e0e0e0;
          padding-bottom: 5px;
        }

        .footer {
          text-align: center;
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #f0f0f0;
          font-size: 12px;
          color: #888;
        }

        .footer p {
          margin: 4px 0;
        }
      </style>
    </head>

    <body>
      <div class="receipt-container">

        <div class="header">
          <h2>Transaction Receipt</h2>
          <p class="subtitle">${escapeHtml(this.transactionCommand)}</p>
        </div>

        <div class="amount-section">
          <span class="currency">Amount</span>
          <div class="amount">${escapeHtml(formatAmount(formData.transactionAmount))}</div>
        </div>

        <table>
          <tr>
            <td class="label">Transaction Date</td>
            <td class="value">${escapeHtml(transactionDate)}</td>
          </tr>
          <tr>
             <td class="label">Transaction ID</td>
             <td class="value">${escapeHtml(this.transactionResponse?.resourceId)}</td>
          </tr>
          <tr>
            <td class="label">Account ID</td>
            <td class="value">${escapeHtml(this.savingAccountId)}</td>
          </tr>
          <tr>
            <td class="label">Payment Type</td>
            <td class="value">${escapeHtml(paymentType?.name || '-')}</td>
          </tr>
          ${formData.note ? `
          <tr>
            <td class="label">Note</td>
            <td class="value">${escapeHtml(formData.note)}</td>
          </tr>
          ` : ''}
          ${paymentDetails}
        </table>

        ${
      responseRows
        ? `
          <div class="section-title">Reference Details</div>
          <table>${responseRows}</table>
        `
        : ''
    }

        <div class="footer">
          <p><strong>Thank you for your business.</strong></p>
          <p>This is a system-generated receipt. No signature is required.</p>
          <p>Printed on ${new Date().toLocaleString()}</p>
        </div>

      </div>
    </body>
  </html>
  `;

    const blob = new Blob([receiptHtml], { type: 'text/html' });
    const blobUrl = URL.createObjectURL(blob);

    const printWindow = window.open(blobUrl, '_blank');

    if (!printWindow) {
      URL.revokeObjectURL(blobUrl);
      return;
    }

    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();

      printWindow.onafterprint = () => {
        printWindow.close();
        URL.revokeObjectURL(blobUrl);
      };
    };
  }


  /**
   * Method to submit the transaction details.
   * @deprecated
   */
  submit() {
    const savingAccountTransactionFormData = this.savingAccountTransactionForm.value;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;
    const prevTransactionDate: Date = this.savingAccountTransactionForm.value.transactionDate;
    if (savingAccountTransactionFormData.transactionDate instanceof Date) {
      savingAccountTransactionFormData.transactionDate = this.dateUtils.formatDate(prevTransactionDate, dateFormat);
    }
    const data = {
      ...savingAccountTransactionFormData,
      dateFormat,
      locale
    };
    data['transactionAmount'] = data['transactionAmount'] * 1;
    this.savingsService
      .executeSavingsAccountTransactionsCommand(this.savingAccountId, this.transactionCommand, data)
      .subscribe((res) => {
        this.router.navigate(['../../transactions'], { relativeTo: this.route });
      });
  }
}
