import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import $ from 'jquery';
import 'jquery-validation';
import ModalForm from '../components/ModalForm';

const BrandManagement = () => {
  const [brands, setBrands] = useState([]);
  const [editingBrand, setEditingBrand] = useState(null);
  const formRef = useRef();
  const [formData, setFormData] = useState({ name: '' });

  useEffect(() => {
    fetchBrands();
  }, []);

  useEffect(() => {
    if (!formRef.current) return;
    $(formRef.current).validate({
      rules: { name: "required" },
      errorClass: 'text-danger',
      errorPlacement: (error, element) => error.insertAfter(element),
    });
  }, [formRef]);

  const fetchBrands = async () => {
    try {
      const res = await api.get('/brands');
      setBrands(res.data);
    } catch {
      toast.error('Failed to fetch brands.');
    }
  };

  const openModal = (brand) => {
    if (brand) {
      setEditingBrand(brand);
      setFormData({ name: brand.name });
    } else {
      setEditingBrand(null);
      setFormData({ name: '' });
    }
    const modalEl = document.getElementById('brandModal');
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
      if (editingBrand) {
        await api.put(`/brands/${editingBrand.id}`, { name: formData.name });
        toast.success('Brand updated');
      } else {
        await api.post('/brands', { name: formData.name });
        toast.success('Brand created');
      }
      fetchBrands();
      const modalEl = document.getElementById('brandModal');
      const modal = window.bootstrap.Modal.getInstance(modalEl);
      modal.hide();
    } catch {
      toast.error('Failed to save brand');
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      await api.patch(`/brands/${id}/status`, { status: currentStatus === '1' ? '2' : '1' });
      toast.success('Brand status updated');
      fetchBrands();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  return (
    <>
      <h2>Brand Management</h2>
      <button className="btn btn-primary mb-3" onClick={() => openModal(null)} data-bs-toggle="modal" data-bs-target="#brandModal">
        Add Brand
      </button>
      <table className="table table-striped">
        <thead>
          <tr><th>Name</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {brands.map(b => (
            <tr key={b.id} className={b.status === '2' ? 'table-danger' : ''}>
              <td>{b.name}</td>
              <td>{b.status === '1' ? 'Active' : 'Deleted'}</td>
              <td>
                <button className="btn btn-sm btn-info me-2" onClick={() => openModal(b)} data-bs-toggle="modal" data-bs-target="#brandModal">
                  Edit
                </button>
                <button className="btn btn-sm btn-warning" onClick={() => toggleStatus(b.id, b.status)}>
                  {b.status === '1' ? 'Soft Delete' : 'Restore'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ModalForm id="brandModal" title={editingBrand ? "Edit Brand" : "Add Brand"}>
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="name" className="form-label">Name*</label>
            <input type="text" id="name" name="name" className="form-control" value={formData.name} onChange={handleChange} />
          </div>
          <button type="submit" className="btn btn-primary">{editingBrand ? 'Update' : 'Create'}</button>
        </form>
      </ModalForm>
    </>
  );
};

export default BrandManagement;
