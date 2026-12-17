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

/** Запланований етап імітації доставки */
export interface DeliveryStep {
  status: OrderStatus;
  at: string;
}

/** Імітація доставки: випадковий час 30 с – 2 хв і розклад етапів */
export interface OrderDelivery {
  durationSec: number;
  estimatedAt: string;
  /** Скільки секунд лишилось на момент відповіді сервера (null — доставку скасовано) */
  remainingSec: number | null;
  deliveredAt: string | null;
  plan: DeliveryStep[];
}

/** Статуси, у яких замовлення ще в дорозі */
export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ['new', 'processing', 'shipped'];

/** Замовлення доставляється (статус ще може змінитися) */
export function isDeliveryInProgress(order: Order): boolean {
  return Boolean(order.delivery) && ACTIVE_ORDER_STATUSES.includes(order.status);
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
  delivery: OrderDelivery | null;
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
