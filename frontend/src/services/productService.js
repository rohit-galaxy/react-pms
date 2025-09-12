import api from './api';

export const getProducts = () => api.get('/products');

export const createProduct = (data) =>
  api.post('/products', data, { headers: { 'Content-Type': 'multipart/form-data' } });

export const updateProduct = (id, data) =>
  api.put(`/products/${id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } });

export const toggleProductStatus = (id, status) =>
  api.patch(`/products/${id}/status`, { status });
