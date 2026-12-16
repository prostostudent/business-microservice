export interface Address {
  city: string;
  street: string;
  postalCode: string;
}

export interface CustomerStats {
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  address: Address;
  stats: CustomerStats;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: Partial<Address>;
}

export interface UpdateProfileRequest {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: Partial<Address>;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** Відповідь /auth/login та /auth/refresh */
export interface AuthSession {
  tokenType: 'Bearer';
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  customer?: Customer;
}
