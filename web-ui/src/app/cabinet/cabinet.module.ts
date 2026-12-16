import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { CabinetLayoutComponent } from './cabinet-layout/cabinet-layout.component';
import { OverviewComponent } from './overview/overview.component';
import { OrderListComponent } from './order-list/order-list.component';
import { OrderDetailComponent } from './order-detail/order-detail.component';
import { ProfileComponent } from './profile/profile.component';
import { SecurityComponent } from './security/security.component';

const routes: Routes = [
  {
    path: '',
    component: CabinetLayoutComponent,
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      { path: 'overview', component: OverviewComponent, title: 'Кабінет — ГаджетМаркет' },
      { path: 'orders', component: OrderListComponent, title: 'Мої замовлення — ГаджетМаркет' },
      { path: 'orders/:id', component: OrderDetailComponent, title: 'Замовлення — ГаджетМаркет' },
      { path: 'profile', component: ProfileComponent, title: 'Особисті дані — ГаджетМаркет' },
      { path: 'security', component: SecurityComponent, title: 'Безпека — ГаджетМаркет' }
    ]
  }
];

/** Особистий кабінет покупця (lazy-loaded модуль, захищений authGuard) */
@NgModule({
  declarations: [
    CabinetLayoutComponent,
    OverviewComponent,
    OrderListComponent,
    OrderDetailComponent,
    ProfileComponent,
    SecurityComponent
  ],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class CabinetModule {}
