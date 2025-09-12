import api from './api';

export const getBrands = (category_id = null) => {
  if (category_id) {
    return api.get(`/brands?category_id=${category_id}`);
  }
  return api.get('/brands');
};

export const createBrand = (data) => api.post('/brands', data);

export const updateBrand = (id, data) => api.put(`/brands/${id}`, data);

export const toggleBrandStatus = (id, status) =>
  api.patch(`/brands/${id}/status`, { status });
