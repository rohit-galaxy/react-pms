import api from './api';

export const getCategories = () => api.get('/categories');
export const createCategory = (data) => api.post('/categories', data);
export const updateCategory = (id, data) => api.put(`/categories/${id}`, data);
export const toggleCategoryStatus = (id, status) =>
  api.patch(`/categories/${id}/status`, { status });
export const checkCategoryName = (name, excludeId) =>
  api.get('/categories/check-name', { params: { name, exclude_id: excludeId } });
