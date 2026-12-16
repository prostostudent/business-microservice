import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Перемикач сторінок: <app-pagination [page]="page" [pages]="pages" (pageChange)="..."> */
@Component({
  selector: 'app-pagination',
  standalone: false,
  template: `
    @if (pages > 1) {
      <nav class="pagination" aria-label="Сторінки">
        <button type="button" class="btn btn--ghost" [disabled]="page <= 1" (click)="go(page - 1)">‹ Назад</button>
        @for (item of visiblePages; track item) {
          <button type="button" class="btn" [class.btn--primary]="item === page" [class.btn--ghost]="item !== page"
                  (click)="go(item)">{{ item }}</button>
        }
        <button type="button" class="btn btn--ghost" [disabled]="page >= pages" (click)="go(page + 1)">Далі ›</button>
      </nav>
    }
  `
})
export class PaginationComponent {
  @Input() page = 1;
  @Input() pages = 1;
  @Output() pageChange = new EventEmitter<number>();

  get visiblePages(): number[] {
    const start = Math.max(1, Math.min(this.page - 2, this.pages - 4));
    const end = Math.min(this.pages, start + 4);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }

  go(page: number): void {
    if (page >= 1 && page <= this.pages && page !== this.page) {
      this.pageChange.emit(page);
    }
  }
}
