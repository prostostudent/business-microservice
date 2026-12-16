import { Injectable } from '@angular/core';
import { BehaviorSubject, map } from 'rxjs';
import { Product } from '../models/product.model';

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  quantity: number;
}

const CART_KEY = 'shop.cart';
const MAX_QUANTITY = 100;

/** Кошик покупця (зберігається в localStorage браузера) */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly itemsSubject = new BehaviorSubject<CartItem[]>(this.load());

  readonly items$ = this.itemsSubject.asObservable();
  readonly count$ = this.items$.pipe(map(items => items.reduce((sum, item) => sum + item.quantity, 0)));
  readonly total$ = this.items$.pipe(map(items => this.calculateTotal(items)));

  get items(): CartItem[] {
    return this.itemsSubject.value;
  }

  add(product: Product, quantity = 1): void {
    const items = [...this.items];
    const existing = items.find(item => item.productId === product.id);
    const limit = Math.min(product.stock, MAX_QUANTITY);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, limit);
      existing.price = product.price;
      existing.stock = product.stock;
    } else {
      items.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
        quantity: Math.min(quantity, limit)
      });
    }
    this.save(items);
  }

  updateQuantity(productId: string, quantity: number): void {
    const items = this.items.map(item =>
      item.productId === productId
        ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock, MAX_QUANTITY)) }
        : item
    );
    this.save(items);
  }

  remove(productId: string): void {
    this.save(this.items.filter(item => item.productId !== productId));
  }

  clear(): void {
    this.save([]);
  }

  calculateTotal(items: CartItem[]): number {
    return Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
  }

  private save(items: CartItem[]): void {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    this.itemsSubject.next(items);
  }

  private load(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  }
}
