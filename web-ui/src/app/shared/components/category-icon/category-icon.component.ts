import { Component, Input } from '@angular/core';

const ICONS: Record<string, string> = {
  'Смартфони': '📱',
  'Ноутбуки': '💻',
  'Навушники': '🎧',
  'Планшети': '📖',
  'Розумні годинники': '⌚',
  'Аксесуари': '🔌'
};

/** Зображення-заглушка товару за категорією */
@Component({
  selector: 'app-category-icon',
  standalone: false,
  template: `<div class="category-icon" [class.category-icon--large]="large" [attr.aria-label]="category">
    {{ icon }}
  </div>`
})
export class CategoryIconComponent {
  @Input() category = '';
  @Input() large = false;

  get icon(): string {
    return ICONS[this.category] ?? '📦';
  }
}
