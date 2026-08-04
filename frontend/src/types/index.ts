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
}

export interface Service {
  id: number;
  title: string;
  description: string;
  icon: string | null;
  is_active: boolean;
  order: number;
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
  categories: number;
  services: number;
  messages: number;
  unread_messages: number;
  featured_products: number;
  recent_messages: ContactMessage[];
}
