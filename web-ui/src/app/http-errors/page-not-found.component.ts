import { Component } from '@angular/core';
import { Location } from '@angular/common';

@Component({
  selector: 'app-page-not-found',
  standalone: false,
  template: `
    <section class="empty-state">
      <div class="empty-state__icon">🔍</div>
      <h1>404: сторінку не знайдено</h1>
      <p class="muted">Можливо, посилання застаріло або сторінку переміщено.</p>
      <div class="actions">
        <button type="button" class="btn btn--ghost" (click)="goBack()">Назад</button>
        <a class="btn btn--primary" routerLink="/products">До каталогу</a>
      </div>
    </section>
  `
})
export class PageNotFoundComponent {
  constructor(private location: Location) {}

  goBack(): void {
    this.location.back();
  }
}
