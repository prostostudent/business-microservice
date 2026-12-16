import { Address, Customer } from './customer.model';

export type OrderStatus = 'new' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: { fullName: string; email: string; phone: string };
  shippingAddress: Address;
  items: OrderItem[];
  itemsCount: number;
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; changedAt: string; comment: string }[];
  comment: string;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderRequest {
  items: { productId: string; quantity: number }[];
  shippingAddress?: Partial<Address>;
  contactPhone?: string;
  comment?: string;
}

/** Агрегована відповідь API Gateway /api/cabinet */
export interface CabinetData {
  customer: Customer;
  recentOrders: Order[];
  ordersTotal: number;
  warnings: string[];
}
