import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  // sessionStorage: token lost on tab close — XSS cannot persist it cross-session (OWASP A02)
  const token = sessionStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      sessionStorage.removeItem('admin_token');
      // Only redirect within /admin to prevent open redirect (OWASP A01)
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login');
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Public API
export const publicApi = {
  getCategories: () => api.get('/v1/categories'),
  getCategory: (slug: string) => api.get(`/v1/categories/${slug}`),
  getProducts: (params?: Record<string, unknown>) => api.get('/v1/products', { params }),
  getFeaturedProducts: () => api.get('/v1/products/featured'),
  getProduct: (slug: string) => api.get(`/v1/products/${slug}`),
  getServices: () => api.get('/v1/services'),
  sendContact: (data: Record<string, string>) => api.post('/v1/contact', data),
};

// Admin API
export const adminApi = {
  login: (email: string, password: string) => api.post('/admin/login', { email, password }),
  logout: () => api.post('/admin/logout'),
  me: () => api.get('/admin/me'),
  stats: () => api.get('/admin/dashboard/stats'),

  // Products
  getProducts: (params?: Record<string, unknown>) => api.get('/admin/products', { params }),
  createProduct: (data: FormData) => api.post('/admin/products', data),
  updateProduct: (id: number, data: FormData) => api.post(`/admin/products/${id}`, data, { params: { _method: 'PUT' } }),
  deleteProduct: (id: number) => api.delete(`/admin/products/${id}`),

  // Categories
  getCategories: (params?: Record<string, unknown>) => api.get('/admin/categories', { params }),
  createCategory: (data: FormData) => api.post('/admin/categories', data),
  updateCategory: (id: number, data: FormData) => api.post(`/admin/categories/${id}`, data, { params: { _method: 'PUT' } }),
  deleteCategory: (id: number) => api.delete(`/admin/categories/${id}`),

  // Services
  getServices: () => api.get('/admin/services'),
  createService: (data: Record<string, unknown>) => api.post('/admin/services', data),
  updateService: (id: number, data: Record<string, unknown>) => api.put(`/admin/services/${id}`, data),
  deleteService: (id: number) => api.delete(`/admin/services/${id}`),

  // Messages
  getMessages: (params?: Record<string, unknown>) => api.get('/admin/messages', { params }),
  getMessage: (id: number) => api.get(`/admin/messages/${id}`),
  deleteMessage: (id: number) => api.delete(`/admin/messages/${id}`),

  // Warranties
  getWarranties: (params?: Record<string, unknown>) => api.get('/admin/warranties', { params }),
  getWarranty: (id: number) => api.get(`/admin/warranties/${id}`),
  createWarranty: (data: Record<string, unknown>) => api.post('/admin/warranties', data),
  updateWarranty: (id: number, data: Record<string, unknown>) => api.put(`/admin/warranties/${id}`, data),
  deleteWarranty: (id: number) => api.delete(`/admin/warranties/${id}`),
  voidWarranty: (id: number, reason: string) => api.post(`/admin/warranties/${id}/void`, { reason }),
  restoreWarranty: (id: number) => api.post(`/admin/warranties/${id}/restore`),

  // Users (admin-only)
  getUsers: (params?: Record<string, unknown>) => api.get('/admin/users', { params }),
  createUser: (data: Record<string, unknown>) => api.post('/admin/users', data),
  updateUser: (id: number, data: Record<string, unknown>) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
};
