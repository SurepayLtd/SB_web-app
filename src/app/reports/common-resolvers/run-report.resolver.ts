/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, Resolve } from '@angular/router';
import { Report } from 'app/reports/reports.component';


/** rxjs Imports */
import { Observable } from 'rxjs';

/** Custom Services */
import { ReportsService } from '../reports.service';
import { ReportParameter } from 'app/reports/common-models/report-parameter.model';

/**
 * Reports data resolver.
 */
@Injectable()
export class RunReportResolver {
  private reportsService = inject(ReportsService);

  resolve(route: ActivatedRouteSnapshot): Observable<ReportParameter[]> {
    const reportName = route.params['name'];

    const reports = route.parent?.data['reports'] as Report[];
    const report = reports?.find((item) => item.reportName === reportName);

    if (!report) {
      throw new Error(`Report '${reportName}' was not found.`);
    }

    return this.reportsService.getReportParams(reportName, report.selfService);
  }
}
