import { Component, OnInit } from '@angular/core';
import { CabinetData } from '../../core/models/order.model';
import { CustomerService } from '../../core/services/customer.service';
import { getErrorMessage } from '../../core/utils/api-error';

/**
 * Огляд кабінету: профіль + статистика + останні замовлення.
 * Дані отримуються одним запитом GET /api/cabinet (агрегація в API Gateway).
 */
@Component({
  selector: 'app-overview',
  standalone: false,
  templateUrl: './overview.component.html'
})
export class OverviewComponent implements OnInit {
  data: CabinetData | null = null;
  loading = true;
  error = '';

  constructor(private customers: CustomerService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.customers.getCabinet().subscribe({
      next: data => {
        this.data = data;
        this.loading = false;
      },
      error: error => {
        this.error = getErrorMessage(error, 'Не вдалося завантажити кабінет');
        this.loading = false;
      }
    });
  }

  get hasAddress(): boolean {
    const address = this.data?.customer.address;
    return Boolean(address && (address.city || address.street));
  }
}
