import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PageNotFoundComponent } from './http-errors/page-not-found.component';
import { authGuard } from './core/guards/auth.guard';

/**
 * Функціональні модулі завантажуються ліниво (lazy loading) під час першого переходу.
 */
const routes: Routes = [
  { path: '', redirectTo: '/products', pathMatch: 'full' },
  {
    path: 'products',
    loadChildren: () => import('./catalog/catalog.module').then(m => m.CatalogModule)
  },
  {
    path: 'cart',
    loadChildren: () => import('./cart/cart.module').then(m => m.CartModule)
  },
  {
    path: '',
    loadChildren: () => import('./auth/auth.module').then(m => m.AuthModule)
  },
  {
    path: 'cabinet',
    canActivate: [authGuard],
    loadChildren: () => import('./cabinet/cabinet.module').then(m => m.CabinetModule)
  },
  { path: '**', component: PageNotFoundComponent }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      scrollPositionRestoration: 'top',
      bindToComponentInputs: false
    })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}
