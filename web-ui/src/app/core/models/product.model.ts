export interface ProductAttribute {
  name: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  price: number;
  currency: string;
  attributes: ProductAttribute[];
  stock: number;
  inStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProductSort = 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc' | 'newest';

/** Параметри пошуку товарів за назвою, ціною, описом та атрибутами */
export interface ProductSearchParams {
  q?: string;
  name?: string;
  description?: string;
  minPrice?: number;
  maxPrice?: number;
  category?: string;
  /** Атрибути у форматі "Назва:Значення" */
  attr?: string[];
  inStock?: boolean;
  sort?: ProductSort;
  page?: number;
  limit?: number;
}

export interface ProductFacets {
  categories: { name: string; count: number }[];
  attributes: { name: string; values: string[] }[];
  price: { min: number; max: number };
}
