import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { guestGuard } from '../core/guards/auth.guard';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';

const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard], title: 'Вхід — ГаджетМаркет' },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard], title: 'Реєстрація — ГаджетМаркет' }
];

/** Реєстрація та вхід покупця (lazy-loaded модуль) */
@NgModule({
  declarations: [LoginComponent, RegisterComponent],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class AuthModule {}
