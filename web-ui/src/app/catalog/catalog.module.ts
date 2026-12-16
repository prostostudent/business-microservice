import { NgModule } from '@angular/core';
import { SharedModule } from '../shared/shared.module';
import { CatalogRoutingModule } from './catalog-routing.module';
import { ProductListComponent } from './product-list/product-list.component';
import { ProductDetailComponent } from './product-detail/product-detail.component';

/** Каталог товарів: пошук і картка товару (lazy-loaded модуль) */
@NgModule({
  declarations: [ProductListComponent, ProductDetailComponent],
  imports: [SharedModule, CatalogRoutingModule]
})
export class CatalogModule {}
