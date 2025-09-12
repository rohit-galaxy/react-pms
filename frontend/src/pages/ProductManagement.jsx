import React, { useEffect, useState, useMemo, useContext } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
} from "@tanstack/react-table";

import api from "../services/api";
import { toast } from "react-toastify";
import AuthContext from "../components/AuthContext";
import Swal from "sweetalert2";
import { Modal, Button } from "react-bootstrap";

const ProductManagement = () => {
  const { auth } = useContext(AuthContext);
  const isAdmin = auth.user?.is_admin ?? false;

  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [creators, setCreators] = useState([]);  // New: list of product creators

  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    brand_id: "",
    category_id: "",
    image: null,
    imagePreview: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [showModal, setShowModal] = useState(false);

  // For pagination, sorting, filtering (search)
  const [globalFilter, setGlobalFilter] = useState("");
  const [creatorFilter, setCreatorFilter] = useState("all"); // New: creator filter
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

  useEffect(() => {
    fetchCategories();
    fetchProducts();
    fetchCreators(); // Fetch creators on mount
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await api.get("/categories");
      setCategories(res.data);
    } catch {
      toast.error("Failed to fetch categories.");
    }
  };

  const fetchBrandsByCategory = async (categoryId) => {
    if (!categoryId) {
      setBrands([]);
      setFormData((prev) => ({ ...prev, brand_id: "" }));
      return;
    }
    try {
      const res = await api.get(`/brands?category_id=${categoryId}`);
      setBrands(res.data);
    } catch {
      toast.error("Failed to fetch brands for category.");
      setBrands([]);
      setFormData((prev) => ({ ...prev, brand_id: "" }));
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await api.get("/products");
      setProducts(res.data);
    } catch {
      toast.error("Failed to fetch products.");
    }
  };

  // Fetch all product creators for filter dropdown
  const fetchCreators = async () => {
    try {
      const res = await api.get("/products/creators");
      setCreators(res.data);
    } catch {
      toast.error("Failed to fetch product creators.");
    }
  };

  // Modal open/close handling
  const openModal = (product = null) => {
    setFormErrors({});
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name || "",
        description: product.description || "",
        brand_id: product.brand_id || "",
        category_id: product.category_id || "",
        image: null,
        imagePreview: product.image_path
          ? `${api.defaults.baseURL}/uploads/${product.image_path}`
          : "",
      });
      fetchBrandsByCategory(product.category_id);
    } else {
      setEditingProduct(null);
      setFormData({
        name: "",
        description: "",
        brand_id: "",
        category_id: "",
        image: null,
        imagePreview: "",
      });
      setBrands([]);
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setFormData({
      name: "",
      description: "",
      brand_id: "",
      category_id: "",
      image: null,
      imagePreview: "",
    });
    setFormErrors({});
  };

  // Validation (can be expanded)
  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = "Name is required.";
    if (!formData.category_id) errors.category_id = "Category is required.";
    if (!formData.brand_id) errors.brand_id = "Brand is required.";
    return errors;
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "category_id") {
      setFormData((prev) => ({ ...prev, category_id: value, brand_id: "" }));
      fetchBrandsByCategory(value);
    } else if (name === "image" && files && files.length > 0) {
      const file = files[0];
      setFormData((prev) => ({
        ...prev,
        image: file,
        imagePreview: URL.createObjectURL(file),
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length) {
      setFormErrors(errors);
      return;
    }

    const payload = new FormData();
    payload.append("name", formData.name);
    payload.append("description", formData.description);
    payload.append("brand_id", formData.brand_id);
    payload.append("category_id", formData.category_id);
    if (formData.image) {
      payload.append("image", formData.image);
    }

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Product updated");
      } else {
        await api.post("/products", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Product created");
      }
      await fetchProducts();
      closeModal();
    } catch (error) {
      const message =
        error.response?.data?.error ||
        JSON.stringify(error.response?.data) ||
        "Failed to save product.";
      toast.error(message);
    }
  };

  // Soft delete and status toggle
  const toggleStatus = async (id, currentStatus) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to change the product status?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, change it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      const newStatus = currentStatus === "1" ? "0" : "1";
      await api.patch(`/products/${id}/status`, { status: newStatus });
      toast.success("Product status updated");
      await fetchProducts();
    } catch {
      toast.error("Failed to update product status.");
    }
  };

  const softDeleteProduct = async (id) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "This will soft delete the product.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      await api.patch(`/products/${id}/soft-delete`);
      toast.success("Product soft deleted");
      await fetchProducts();
    } catch {
      toast.error("Failed to soft delete product");
    }
  };

  // Filter products by creator and global search filter
  const filteredProducts = useMemo(() => {
    let filtered = products;

    if (creatorFilter !== "all") {
      filtered = filtered.filter(
        (p) => p.created_by && p.created_by.toString() === creatorFilter.toString()
      );
    }

    if (globalFilter.trim()) {
      const lowerFilter = globalFilter.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          (p.name && p.name.toLowerCase().includes(lowerFilter)) ||
          (p.brand_name && p.brand_name.toLowerCase().includes(lowerFilter)) ||
          (p.category_name && p.category_name.toLowerCase().includes(lowerFilter)) ||
          (p.creator_email && p.creator_email.toLowerCase().includes(lowerFilter))
      );
    }

    return filtered;
  }, [products, creatorFilter, globalFilter]);

  // Columns including Created By column
  const columns = useMemo(
    () => [
      {
        header: "Name",
        accessorKey: "name",
      },
      {
        header: "Brand",
        accessorKey: "brand_name",
      },
      {
        header: "Category",
        accessorKey: "category_name",
      },
      {
        header: "Created By",
        accessorFn: (p) => {
          if (!p.creator_email) return <em>Unknown</em>;
          return p.creator_email.split("@")[0];
        },
      },
      {
  header: "Image",
  cell: ({ row }) => {
    const p = row.original;
    const imageSrc = `${api.defaults.baseURL}/uploads/${p.image_path}`;

    console.log('Image src:', api.defaults.baseURL);  // <-- add this here for debugging
    return p.image_path ? (
      <img
        src={imageSrc}
        alt={p.name}
        width={50}
        height={50}
        style={{ objectFit: "cover", borderRadius: "4px" }}
      />
    ) : (
      <em>No image</em>
    );
  },
},

      {
        header: "Status",
        cell: ({ row }) => {
          const p = row.original;
          if (p.status === "2") {
            return <span className="text-danger">Deleted</span>;
          }
          return (
            <div className="form-check form-switch">
              <input
                type="checkbox"
                className="form-check-input"
                id={`toggle-${p.id}`}
                checked={p.status === "1"}
                onChange={() => toggleStatus(p.id, p.status)}
                disabled={!isAdmin}
              />
              <label className="form-check-label" htmlFor={`toggle-${p.id}`}>
                {p.status === "1" ? "Active" : "Inactive"}
              </label>
            </div>
          );
        },
      },
      ...(isAdmin
        ? [
            {
              header: "Actions",
              cell: ({ row }) => {
                const p = row.original;
                return (
                  <>
                    <Button
                      size="sm"
                      variant="info"
                      onClick={() => openModal(p)}
                      disabled={p.status === "2"}
                      className="me-2"
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => softDeleteProduct(p.id)}
                      disabled={p.status === "2"}
                    >
                      Delete
                    </Button>
                  </>
                );
              },
            },
          ]
        : []),
    ],
    [isAdmin]
  );

  const table = useReactTable({
    data: filteredProducts,
    columns,
    state: { sorting, pagination, globalFilter },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  });

  return (
    <div>
      <h2>Product Management</h2>

      <div className="d-flex mb-3 align-items-center gap-2">
        <Button variant="primary" onClick={() => openModal(null)}>
          Add Product
        </Button>

        <select
          className="form-select"
          style={{ maxWidth: 200 }}
          value={creatorFilter}
          onChange={(e) => setCreatorFilter(e.target.value)}
        >
          <option value="all">All Creators</option>
          {creators.map((creator) => (
            <option key={creator.id} value={creator.id}>
              {creator.email.split("@")[0]}
            </option>
          ))}
        </select>

        <input
          type="text"
          className="form-control ms-auto"
          placeholder="Search..."
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          style={{ maxWidth: 250 }}
        />
      </div>

      <div className="table-responsive">
        <table className="table table-bordered table-hover">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    style={{
                      cursor: header.column.getCanSort()
                        ? "pointer"
                        : "default",
                    }}
                  >
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )}
                    {{
                      asc: " 🔼",
                      desc: " 🔽",
                    }[header.column.getIsSorted()] ?? null}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={row.original.status === "2" ? "table-danger" : ""}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="text-center">
                  No products found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="d-flex justify-content-between align-items-center mt-3">
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            className="me-2"
          >
            {"<<"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="me-2"
          >
            {"<"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="me-2"
          >
            {">"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            {">>"}
          </Button>
        </div>
        <div>
          Page{" "}
          <strong>
            {table.getState().pagination.pageIndex + 1} of{" "}
            {table.getPageCount()}
          </strong>
        </div>
        <div>
          <select
            className="form-select"
            value={table.getState().pagination.pageSize}
            onChange={(e) => {
              table.setPageSize(Number(e.target.value));
            }}
          >
            {[10, 20, 30, 40, 50].map((pageSize) => (
              <option key={pageSize} value={pageSize}>
                Show {pageSize}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Modal for Add/Edit Product */}
      <Modal
        show={showModal}
        onHide={closeModal}
        backdrop="static"
        keyboard={false}
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {editingProduct ? "Edit Product" : "Add Product"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSubmit} id="product-form">
            <div className="mb-3">
              <label className="form-label">Name</label>
              <input
                type="text"
                name="name"
                className={`form-control ${
                  formErrors.name ? "is-invalid" : ""
                }`}
                value={formData.name}
                onChange={handleChange}
              />
              {formErrors.name && (
                <div className="invalid-feedback">{formErrors.name}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label">Description</label>
              <textarea
                name="description"
                className="form-control"
                value={formData.description}
                onChange={handleChange}
              />
            </div>

            <div className="mb-3">
              <label className="form-label">Category</label>
              <select
                name="category_id"
                className={`form-select ${
                  formErrors.category_id ? "is-invalid" : ""
                }`}
                value={formData.category_id}
                onChange={handleChange}
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {formErrors.category_id && (
                <div className="invalid-feedback">{formErrors.category_id}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label">Brand</label>
              <select
                name="brand_id"
                className={`form-select ${
                  formErrors.brand_id ? "is-invalid" : ""
                }`}
                value={formData.brand_id}
                onChange={handleChange}
                disabled={brands.length === 0}
              >
                <option value="">Select brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
              {formErrors.brand_id && (
                <div className="invalid-feedback">{formErrors.brand_id}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label">Image</label>
              <input
                type="file"
                name="image"
                accept="image/*"
                className="form-control"
                onChange={handleChange}
              />
              {formData.imagePreview && (
                <img
                  src={formData.imagePreview}
                  alt="Preview"
                  className="img-thumbnail mt-2"
                  style={{ maxHeight: "150px" }}
                />
              )}
            </div>
          </form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeModal}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="product-form">
            {editingProduct ? "Update" : "Create"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default ProductManagement;
