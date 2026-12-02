import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { SystemService } from '../../system.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { MatButtonModule } from '@angular/material/button';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { MatDivider } from '@angular/material/list';
import { MatCardHeader, MatCardSubtitle, MatCardTitle } from '@angular/material/card';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatNoDataRow,
  MatRow,
  MatRowDef,
  MatTable
} from '@angular/material/table';
import { MatTooltip } from '@angular/material/tooltip';

@Component({
  selector: 'mifosx-credit-bureau-organisation',
  templateUrl: './credit-bureau-organisation.component.html',
  styleUrls: ['./credit-bureau-organisation.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatButtonModule,
    FaIconComponent,
    MatDivider,
    MatCardHeader,
    MatCardTitle,
    MatCardSubtitle,
    MatColumnDef,
    MatHeaderCell,
    MatCell,
    MatHeaderRow,
    MatRow,
    MatTooltip,
    MatTable,
    MatHeaderRowDef,
    MatRowDef,
    MatNoDataRow,
    MatHeaderCellDef,
    MatCellDef,
  ]
})
export class CreditBureauOrganisationComponent implements OnInit {


  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private systemService = inject(SystemService);
  /**
   * Organisation Credit Bureau Data.
   *
   * Represents the single organisation credit bureau configuration
   * selected from the credit bureau organisations list.
   */
  organisation: any;

  /**
   * Loan Product Mappings attached to this Organisation Credit Bureau.
   *
   * An organisation credit bureau can have multiple loan product mappings.
   */
  mappings: any[] = [];

  /**
   * Organisation Credit Bureau ID.
   *
   * Identifies the organisation credit bureau configuration and is used
   * when retrieving, creating and managing its loan product mappings.
   */
  organisationBureauId: any;

  /**
   * Columns displayed in the loan product mappings table.
   */
  displayedColumns: string[] = [
    'loanProductName',
    'creditbureauSummary',
    'mandatory',
    'skipOnFailure',
    'stalePeriod',
    'active',
    'actions'
  ];


  constructor() {

    this.route.data.subscribe((data: any) => {
      const pageData = data.pageData;

      this.organisation = pageData.organisation;
      this.organisationBureauId = pageData.organisationCreditBureauId;
      this.mappings = pageData.mappings ?? [];

    });
  }

  /**
   * Initializes the organisation credit bureau component.
   */
  ngOnInit(): void {
    this.loadMappings();
  }

  /**
   * Navigates to the loan product mapping form to create a new mapping.
   *
   * The organisation credit bureau ID is retained in the parent route.
   */
  addMapping(): void {
    this.router.navigate(['mappings', 'new'], {
        relativeTo: this.route
      }
    );
  }

  /**
   * Navigates to the loan product mapping details page.
   *
   * @param {any} mapping Loan product mapping to view.
   */
  viewMapping(mapping: any): void {
    this.router.navigate(['mappings', mapping.loanProductId, 'view'], {
        relativeTo: this.route
      }
    );
  }

  /**
   * Navigates to the loan product mapping form in edit mode.
   *
   * @param {any} mapping Loan product mapping to edit.
   */
  editMapping(mapping: any): void {
    this.router.navigate(['mappings', mapping.loanProductId, 'edit'], {
        relativeTo: this.route
      }
    );
  }

  /**
   * Retrieves the latest loan product mappings for this organisation credit bureau.
   */
  loadMappings(): void {
    if (!this.organisationBureauId) {
      return;
    }

    this.systemService.getCreditBureauLoanProductMapping(this.organisationBureauId).subscribe({
      next: (response: any) => {
        this.mappings = Array.isArray(response) ? response : (response?.data ?? response?.content ?? []);
      },
      error: (error: any) => {
        console.error('Failed to load loan product mappings:', error);
      }
    });
  }
}
