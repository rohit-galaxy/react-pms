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

const BrandManagement = () => {
  const { auth } = useContext(AuthContext);
  const isAdmin = auth.user?.is_admin ?? false;
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [creators, setCreators] = useState([]); // For filter dropdown
  const [creatorFilter, setCreatorFilter] = useState("all");
  const [editingBrand, setEditingBrand] = useState(null);
  const [formData, setFormData] = useState({ name: "", category_id: "" });
  const [formErrors, setFormErrors] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
useEffect(() => {
  fetchBrands();
  fetchCategories();
  if (isAdmin) {
    fetchCreators();
  }
}, [isAdmin]);


  const fetchBrands = async () => {
    try {
      const res = await api.get("/brands");
      setBrands(res.data);
    } catch {
      toast.error("Failed to fetch brands.");
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get("/categories");
      setCategories(res.data.filter((c) => c.status !== "2")); // exclude deleted
    } catch {
      toast.error("Failed to fetch categories.");
    }
  };

  const fetchCreators = async () => {
    try {
      const res = await api.get("/users");
      setCreators(res.data);
    } catch {
      toast.error("Failed to fetch creators.");
    }
  };

  // Filter brands by creator if filter applied
  const filteredBrands = useMemo(() => {
  let filtered = brands;
  if (isAdmin && creatorFilter !== "all") {
    filtered = filtered.filter(
      (b) =>
        b.created_by && b.created_by.toString() === creatorFilter.toString()
    );
  }
    // Also apply global filter on name, category name, and creator email prefix
    if (globalFilter.trim()) {
      const lowerFilter = globalFilter.toLowerCase();
      filtered = filtered.filter(
        (b) =>
          (b.name && b.name.toLowerCase().includes(lowerFilter)) ||
          (b.category_name &&
            b.category_name.toLowerCase().includes(lowerFilter)) ||
          (b.creator_email &&
            b.creator_email.toLowerCase().includes(lowerFilter))
      );
    }
    return filtered;
  }, [brands, creatorFilter, globalFilter, isAdmin]);

  const openModal = (brand = null) => {
    setFormErrors({});
    if (brand) {
      setEditingBrand(brand);
      setFormData({
        name: brand.name,
        category_id: brand.category_id || "",
      });
    } else {
      setEditingBrand(null);
      setFormData({ name: "", category_id: "" });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingBrand(null);
    setFormData({ name: "", category_id: "" });
    setFormErrors({});
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = "Name is required.";
    if (!formData.category_id) errors.category_id = "Category is required.";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      if (editingBrand) {
        await api.put(`/brands/${editingBrand.id}`, formData);
        toast.success("Brand updated");
      } else {
        await api.post("/brands", formData);
        toast.success("Brand created");
      }
      await fetchBrands();
      closeModal();
    } catch (err) {
      const errorMsg = err.response?.data?.msg || "Failed to save brand";
      if (errorMsg.toLowerCase().includes("already exists")) {
        setFormErrors((prev) => ({ ...prev, name: errorMsg }));
      } else {
        toast.error(errorMsg);
      }
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to change the brand status?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, change it",
      cancelButtonText: "Cancel",
    });
    if (!confirmed.isConfirmed) return;
    try {
      const newStatus = currentStatus === "1" ? "0" : "1";
      await api.patch(`/brands/${id}/status`, { status: newStatus });
      toast.success("Brand status updated");
      await fetchBrands();
    } catch {
      toast.error("Failed to update status.");
    }
  };

  const softDeleteBrand = async (id) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "This will soft delete the brand.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel",
    });
    if (!confirmed.isConfirmed) return;
    try {
      await api.patch(`/brands/${id}/soft-delete`);
      toast.success("Brand soft deleted");
      await fetchBrands();
    } catch {
      toast.error("Failed to soft delete brand.");
    }
  };

  const getCreatorEmailPrefix = (brand) => {
    if (!brand.creator_email) return <em>Unknown</em>;
    return brand.creator_email.split("@")[0];
  };

  const columns = useMemo(() => {
    const baseColumns = [
      {
        header: "ID",
        accessorKey: "id",
      },
      {
        header: "Name",
        accessorKey: "name",
      },
      {
        header: "Category",
        accessorFn: (row) => row.category_name || "—",
      },
      {
        header: "Created By",
        cell: ({ row }) => getCreatorEmailPrefix(row.original),
      },
      {
        header: "Status",
        cell: ({ row }) => {
          const brand = row.original;
          if (brand.status === "2") {
            return <span className="text-danger">Deleted</span>;
          }
          return (
            <div className="form-check form-switch d-flex align-items-center">
              <input
                type="checkbox"
                className="form-check-input"
                id={`toggle-${brand.id}`}
                checked={brand.status === "1"}
                onChange={() => toggleStatus(brand.id, brand.status)}
                disabled={!isAdmin}
              />
              <label htmlFor={`toggle-${brand.id}`} className="ms-2 mb-0">
                {brand.status === "1" ? "Active" : "Inactive"}
              </label>
            </div>
          );
        },
      },
    ];
    if (isAdmin) {
      baseColumns.push({
        header: "Actions",
        cell: ({ row }) => {
          const brand = row.original;
          return (
            <>
              <Button
                size="sm"
                variant="info"
                onClick={() => openModal(brand)}
                disabled={brand.status === "2"}
                className="me-2"
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => softDeleteBrand(brand.id)}
                disabled={brand.status === "2"}
              >
                Delete
              </Button>
            </>
          );
        },
      });
    }
    return baseColumns;
  }, [isAdmin]);

  const table = useReactTable({
    data: filteredBrands,
    columns,
    state: {
      sorting,
      pagination,
      globalFilter,
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  });

  return (
    <div>
      <h2>Brand Management</h2>

      <div className="d-flex mb-3 align-items-center">
        <Button
          variant="primary"
          onClick={() => openModal()}
          disabled={!isAdmin}
        >
          Add Brand
        </Button>

        <select
          className="form-select ms-3"
          style={{ width: 200 }}
          value={creatorFilter}
          onChange={(e) => setCreatorFilter(e.target.value)}
        >
          <option value="all">All Creators</option>
          {creators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.username || c.name || "Unknown"}
            </option>
          ))}
        </select>

        <input
          type="text"
          className="form-control ms-auto"
          style={{ width: 250 }}
          placeholder="Search brands..."
          value={globalFilter ?? ""}
          onChange={(e) => setGlobalFilter(e.target.value)}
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
                  No brands found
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
          >
            {"<<"}
          </Button>{" "}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            {"<"}
          </Button>{" "}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            {">"}
          </Button>{" "}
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
            {pagination.pageIndex + 1} of {table.getPageCount()}
          </strong>{" "}
        </div>
        <div>
          <select
            className="form-select form-select-sm"
            value={pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
          >
            {[5, 10, 20, 25, 50].map((size) => (
              <option key={size} value={size}>
                Show {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Modal for Add/Edit */}
      <Modal show={showModal} onHide={closeModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingBrand ? "Edit Brand" : "Add Brand"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="name" className="form-label">
                Name*
              </label>
              <input
                type="text"
                id="name"
                name="name"
                className={`form-control ${
                  formErrors.name ? "is-invalid" : ""
                }`}
                value={formData.name}
                onChange={handleChange}
                disabled={editingBrand?.status === "2"}
                autoFocus
              />
              {formErrors.name && (
                <div className="invalid-feedback">{formErrors.name}</div>
              )}
            </div>
            <div className="mb-3">
              <label htmlFor="category_id" className="form-label">
                Category*
              </label>
              <select
                id="category_id"
                name="category_id"
                className={`form-select ${
                  formErrors.category_id ? "is-invalid" : ""
                }`}
                value={formData.category_id}
                onChange={handleChange}
                disabled={editingBrand?.status === "2"}
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {formErrors.category_id && (
                <div className="invalid-feedback">{formErrors.category_id}</div>
              )}
            </div>
            <Button
              variant="primary"
              type="submit"
              disabled={editingBrand?.status === "2"}
            >
              {editingBrand ? "Update" : "Create"}
            </Button>
          </form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default BrandManagement;
