import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { OrderStatusPipe } from './pipes/order-status.pipe';
import { CategoryIconComponent } from './components/category-icon/category-icon.component';
import { SpinnerComponent } from './components/spinner/spinner.component';
import { PaginationComponent } from './components/pagination/pagination.component';
import { ProductCardComponent } from './components/product-card/product-card.component';

/**
 * Спільний модуль (SharedModule): компоненти, пайпи та модулі,
 * які використовують функціональні модулі застосунку.
 */
@NgModule({
  declarations: [
    OrderStatusPipe,
    CategoryIconComponent,
    SpinnerComponent,
    PaginationComponent,
    ProductCardComponent
  ],
  imports: [CommonModule, RouterModule],
  exports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    OrderStatusPipe,
    CategoryIconComponent,
    SpinnerComponent,
    PaginationComponent,
    ProductCardComponent
  ]
})
export class SharedModule {}
