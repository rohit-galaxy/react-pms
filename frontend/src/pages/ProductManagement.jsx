import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import $ from 'jquery';
import 'jquery-validation';
import ModalForm from '../components/ModalForm';

const ProductManagement = () => {
  // State for product list, brands, categories
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);

  // Form and modal state
  const [editingProduct, setEditingProduct] = useState(null);
  const formRef = useRef();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    brand_id: '',
    category_id: '',
    image: null,
    imagePreview: '',
  });

  const fetchProducts = async () => {
    try {
      const res = await api.get('/products');
      setProducts(res.data);
    } catch {
      toast.error('Failed to fetch products.');
    }
  };

  const fetchBrands = async () => {
    try {
      const res = await api.get('/brands');
      setBrands(res.data);
    } catch {
      toast.error('Failed to fetch brands.');
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch {
      toast.error('Failed to fetch categories.');
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchBrands();
    fetchCategories();
  }, []);

  // Form validation with jQuery validation for modal form
  useEffect(() => {
    if (!formRef.current) return;

    $(formRef.current).validate({
      rules: {
        name: "required",
        brand_id: "required",
        category_id: "required"
      },
      errorClass: 'text-danger',
      errorPlacement: (error, element) => error.insertAfter(element),
    });
  }, [formRef]);

  const openModal = (product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        description: product.description,
        brand_id: product.brand_id,
        category_id: product.category_id,
        image: null,
        imagePreview: product.image_path ? `/uploads/${product.image_path}` : '',
      });
    } else {
      setEditingProduct(null);
      setFormData({ name: '', description: '', brand_id: '', category_id: '', image: null, imagePreview: '' });
    }
    const modalEl = document.getElementById('productModal');
    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  };

  const handleChange = e => {
    const { name, value, files } = e.target;
    if (name === 'image' && files.length > 0) {
      const file = files[0];
      setFormData(prev => ({ ...prev, image: file, imagePreview: URL.createObjectURL(file) }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!$(formRef.current).valid()) return;

    const payload = new FormData();
    payload.append('name', formData.name);
    payload.append('description', formData.description);
    payload.append('brand_id', formData.brand_id);
    payload.append('category_id', formData.category_id);
    if (formData.image) {
      payload.append('image', formData.image);
    }

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Product updated');
      } else {
        await api.post('/products', payload, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Product created');
      }
      fetchProducts();
      const modalEl = document.getElementById('productModal');
      const modal = window.bootstrap.Modal.getInstance(modalEl);
      modal.hide();
    } catch (err) {
      toast.error('Failed to save product');
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      await api.patch(`/products/${id}/status`, { status: currentStatus === '1' ? '2' : '1' });
      toast.success('Product status updated');
      fetchProducts();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  return (
    <>
      <h2>Product Management</h2>
      <button className="btn btn-primary mb-3" onClick={() => openModal(null)} data-bs-toggle="modal" data-bs-target="#productModal">
        Add Product
      </button>
      <table className="table table-bordered table-striped">
        <thead>
          <tr>
            <th>Name</th><th>Brand</th><th>Category</th><th>Image</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {products.map(p => (
            <tr key={p.id} className={p.status === '2' ? 'table-danger' : ''}>
              <td>{p.name}</td>
              <td>{p.brand_name}</td>
              <td>{p.category_name}</td>
              <td>
                {p.image_path && (
                  <img src={`/uploads/${p.image_path}`} alt="product" width="50" />
                )}
              </td>
              <td>{p.status === '1' ? 'Active' : 'Deleted'}</td>
              <td>
                <button className="btn btn-sm btn-info me-2" onClick={() => openModal(p)} data-bs-toggle="modal" data-bs-target="#productModal">
                  Edit
                </button>
                <button className="btn btn-sm btn-warning" onClick={() => toggleStatus(p.id, p.status)}>
                  {p.status === '1' ? 'Soft Delete' : 'Restore'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ModalForm id="productModal" title={editingProduct ? "Edit Product" : "Add Product"}>
        <form ref={formRef} onSubmit={handleSubmit} encType="multipart/form-data" noValidate>
          <div className="mb-3">
            <label htmlFor="name" className="form-label">Name*</label>
            <input type="text" id="name" name="name" className="form-control" value={formData.name} onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="brand_id" className="form-label">Brand*</label>
            <select id="brand_id" name="brand_id" className="form-select" value={formData.brand_id} onChange={handleChange}>
              <option value="">Select Brand</option>
              {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className="mb-3">
            <label htmlFor="category_id" className="form-label">Category*</label>
            <select id="category_id" name="category_id" className="form-select" value={formData.category_id} onChange={handleChange}>
              <option value="">Select Category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="mb-3">
            <label htmlFor="description" className="form-label">Description</label>
            <textarea id="description" name="description" className="form-control" value={formData.description} onChange={handleChange}></textarea>
          </div>
          <div className="mb-3">
            <label htmlFor="image" className="form-label">Image</label>
            <input type="file" id="image" name="image" className="form-control" onChange={handleChange} accept="image/*" />
          </div>
          {formData.imagePreview && (
            <div className="mb-3">
              <img src={formData.imagePreview} alt="Preview" style={{ maxWidth: '150px' }} />
            </div>
          )}
          <button type="submit" className="btn btn-primary">{editingProduct ? 'Update' : 'Create'}</button>
        </form>
      </ModalForm>
    </>
  );
};

export default ProductManagement;
