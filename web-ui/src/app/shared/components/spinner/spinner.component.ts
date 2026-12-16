import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  standalone: false,
  template: `<div class="spinner" role="status">
    <span class="spinner__circle"></span>
    <span>{{ text }}</span>
  </div>`
})
export class SpinnerComponent {
  @Input() text = 'Завантаження…';
}
