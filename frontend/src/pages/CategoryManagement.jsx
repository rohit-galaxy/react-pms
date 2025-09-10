import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import $ from 'jquery';
import 'jquery-validation';
import ModalForm from '../components/ModalForm';

const CategoryManagement = () => {
  const [categories, setCategories] = useState([]);
  const [editingCategory, setEditingCategory] = useState(null);
  const formRef = useRef();
  const [formData, setFormData] = useState({ name: '' });

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (!formRef.current) return;
    $(formRef.current).validate({
      rules: { name: "required" },
      errorClass: 'text-danger',
      errorPlacement: (error, element) => error.insertAfter(element),
    });
  }, [formRef]);

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch {
      toast.error('Failed to fetch categories.');
    }
  };

  const openModal = (category) => {
    if (category) {
      setEditingCategory(category);
      setFormData({ name: category.name });
    } else {
      setEditingCategory(null);
      setFormData({ name: '' });
    }
    const modalEl = document.getElementById('categoryModal');
    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  };

  const handleChange = e => {
    setFormData({ name: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!$(formRef.current).valid()) return;

    try {
      if (editingCategory) {
        await api.put(`/categories/${editingCategory.id}`, { name: formData.name });
        toast.success('Category updated');
      } else {
        await api.post('/categories', { name: formData.name });
        toast.success('Category created');
      }
      fetchCategories();
      const modalEl = document.getElementById('categoryModal');
      const modal = window.bootstrap.Modal.getInstance(modalEl);
      modal.hide();
    } catch {
      toast.error('Failed to save category');
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      await api.patch(`/categories/${id}/status`, { status: currentStatus === '1' ? '2' : '1' });
      toast.success('Category status updated');
      fetchCategories();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  return (
    <>
      <h2>Category Management</h2>
      <button className="btn btn-primary mb-3" onClick={() => openModal(null)} data-bs-toggle="modal" data-bs-target="#categoryModal">
        Add Category
      </button>
      <table className="table table-striped">
        <thead>
          <tr><th>Name</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {categories.map(c => (
            <tr key={c.id} className={c.status === '2' ? 'table-danger' : ''}>
              <td>{c.name}</td>
              <td>{c.status === '1' ? 'Active' : 'Deleted'}</td>
              <td>
                <button className="btn btn-sm btn-info me-2" onClick={() => openModal(c)} data-bs-toggle="modal" data-bs-target="#categoryModal">
                  Edit
                </button>
                <button className="btn btn-sm btn-warning" onClick={() => toggleStatus(c.id, c.status)}>
                  {c.status === '1' ? 'Soft Delete' : 'Restore'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ModalForm id="categoryModal" title={editingCategory ? "Edit Category" : "Add Category"}>
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="name" className="form-label">Name*</label>
            <input type="text" id="name" name="name" className="form-control" value={formData.name} onChange={handleChange} />
          </div>
          <button type="submit" className="btn btn-primary">{editingCategory ? 'Update' : 'Create'}</button>
        </form>
      </ModalForm>
    </>
  );
};

export default CategoryManagement;
