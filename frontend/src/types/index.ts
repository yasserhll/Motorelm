export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  image_url: string | null;
  type: 'electric_motor' | 'regular_motor' | 'electric_scooter' | 'accessory' | 'spare_part';
  is_active: boolean;
  order: number;
  products_count?: number;
  _pending?: boolean;
}

export interface Product {
  id: number;
  category_id: number;
  category?: Category;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  original_price: number | null;
  image: string | null;
  image_url: string | null;
  images: string[] | null;
  image_urls: string[];
  brand: string | null;
  model: string | null;
  year: number | null;
  is_electric: boolean;
  is_featured: boolean;
  is_available: boolean;
  stock: number;
  specifications: Record<string, string> | null;
  discount_percent?: number | null;
  created_at?: string;
  /** Local change not yet sent to the server (offline mode). */
  _pending?: boolean;
}

export interface Service {
  id: number;
  title: string;
  description: string;
  icon: string | null;
  is_active: boolean;
  order: number;
  _pending?: boolean;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
  _pending?: boolean;
}

export interface Warranty {
  id: number;
  product_id: number;
  product?: Product;
  client_name: string;
  client_phone: string | null;
  reference: string;
  chassis_number: string;
  warranty_start_date: string;
  warranty_end_date: string;
  notes: string | null;
  is_active: boolean;
  status: 'active' | 'expired' | 'voided';
  is_voided: boolean;
  voided_reason: string | null;
  voided_at: string | null;
  voided_by: number | null;
  voided_by_user?: { id: number; name: string } | null;
  created_at: string;
  _pending?: boolean;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'employee';
  is_active: boolean;
  created_at: string;
  _pending?: boolean;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  unit_price: number | string;
  quantity: number;
  line_total: number | string;
}

export interface Order {
  id: number;
  reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
  customer_city: string | null;
  notes: string | null;
  admin_notes: string | null;
  status: OrderStatus;
  total: number | string;
  stock_applied: boolean;
  items?: OrderItem[];
  created_at: string;
  updated_at?: string;
  _pending?: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface DashboardStats {
  products: number;
  featured_products: number;
  unavailable_products: number;
  out_of_stock: number;
  low_stock: number;
  categories: number;
  services: number;
  warranties: number;
  warranties_active: number;
  warranties_expiring: number;
  orders: number;
  orders_pending: number;
  orders_in_progress: number;
  messages: number;
  unread_messages: number;
  /** null for employees (account management is admin-only) */
  users: number | null;
  recent_messages: ContactMessage[];
  recent_orders: Order[];
}
