import api from './api';

export const getUsers = () => api.get('/users');

export const updateUserStatus = (id, status) =>
  api.patch(`/users/${id}/status`, { status });
