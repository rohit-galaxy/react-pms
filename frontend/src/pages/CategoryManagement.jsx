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

const CategoryManagement = () => {
  const { auth } = useContext(AuthContext);
  const isAdmin = auth.user?.is_admin ?? false;

  const [categories, setCategories] = useState([]);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({ name: "" });
  const [formErrors, setFormErrors] = useState({});
  const [showModal, setShowModal] = useState(false);

  // New states for pagination + filtering / search + creator filter
  const [globalFilter, setGlobalFilter] = useState("");
  const [creatorFilter, setCreatorFilter] = useState("");
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await api.get("/categories");
      setCategories(res.data);
    } catch (err) {
      toast.error("Failed to fetch categories.");
    }
  };

  const openModal = (category = null) => {
    setFormErrors({});
    if (category) {
      setEditingCategory(category);
      setFormData({ name: category.name });
    } else {
      setEditingCategory(null);
      setFormData({ name: "" });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingCategory(null);
    setFormData({ name: "" });
    setFormErrors({});
  };

  const validateName = async (name, excludeId = null) => {
    try {
      const res = await api.get("/categories/check-name", {
        params: { name, exclude_id: excludeId },
      });
      return !res.data.exists;
    } catch (err) {
      return true;
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, name: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});

    const name = formData.name.trim();
    if (!name || name.length < 2 || name.length > 50) {
      setFormErrors({ name: "Name must be between 2 and 50 characters." });
      return;
    }

    const isUnique = await validateName(name, editingCategory?.id);
    if (!isUnique) {
      setFormErrors({ name: "This category already exists." });
      return;
    }

    try {
      if (editingCategory) {
        await api.put(`/categories/${editingCategory.id}`, { name });
        toast.success("Category updated");
      } else {
        // Save created_by as email prefix from auth.user.email
        const created_by = auth.user?.email?.split("@")[0] || "unknown";
        await api.post(`/categories`, { name, created_by });
        toast.success("Category created");
      }
      await fetchCategories();
      closeModal();
    } catch (err) {
      setFormErrors({ name: err.response?.data?.msg || "Save failed" });
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to change the category status?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, change it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      const newStatus = currentStatus === "1" ? "0" : "1";
      await api.patch(`/categories/${id}/status`, { status: newStatus });
      toast.success("Category status updated");
      await fetchCategories();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  const softDeleteCategory = async (id) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "This will soft delete the category and all related brands/products.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      await api.patch(`/categories/${id}/soft-delete`);
      toast.success("Category soft deleted");
      await fetchCategories();
    } catch (err) {
      toast.error("Failed to soft delete category");
    }
  };

  // Get unique creators for dropdown filter (filter out falsy values)
  const uniqueCreators = useMemo(() => {
    const creators = categories.map((c) => c.created_by);
    return [...new Set(creators)].filter(Boolean);
  }, [categories]);

  // Filter categories by creator dropdown filter
  const filteredData = useMemo(() => {
    let filtered = categories;

    // Apply creator filter
    if (creatorFilter) {
      filtered = filtered.filter((c) => c.created_by === creatorFilter);
    }

    // Global search filter - fallback, also filter by name or creator or id
    if (globalFilter) {
      const search = globalFilter.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          (c.created_by && c.created_by.toLowerCase().includes(search)) ||
          c.id.toString().includes(search)
      );
    }

    return filtered;
  }, [categories, creatorFilter, globalFilter]);

  const columns = useMemo(() => {
    return [
      {
        header: "ID",
        accessorKey: "id",
      },
      {
        header: "Name",
        accessorKey: "name",
      },
      {
        header: "Created By",
        accessorKey: "created_by",
        cell: ({ getValue }) => getValue() || <em>Unknown</em>,
      },
      {
        header: "Status",
        cell: ({ row }) => {
          const cat = row.original;
          if (cat.status === "2") {
            return <span className="text-danger">Deleted</span>;
          }
          return (
            <div className="form-check form-switch">
              <input
                type="checkbox"
                className="form-check-input"
                id={`toggle-${cat.id}`}
                checked={cat.status === "1"}
                onChange={() => toggleStatus(cat.id, cat.status)}
                disabled={!isAdmin}
              />
              <label className="form-check-label" htmlFor={`toggle-${cat.id}`}>
                {cat.status === "1" ? "Active" : "Inactive"}
              </label>
            </div>
          );
        },
      },
      {
        header: "Brands",
        cell: ({ row }) => {
          const cat = row.original;
          return cat.brands && cat.brands.length > 0 ? (
            <ul className="mb-0">
              {cat.brands.map((b) => (
                <li key={b.id}>{b.name}</li>
              ))}
            </ul>
          ) : (
            <em>No brands</em>
          );
        },
      },
      ...(isAdmin
        ? [
            {
              header: "Actions",
              cell: ({ row }) => {
                const cat = row.original;
                return (
                  <>
                    <Button
                      size="sm"
                      variant="info"
                      onClick={() => openModal(cat)}
                      disabled={cat.status === "2"}
                      className="me-2"
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => softDeleteCategory(cat.id)}
                      disabled={cat.status === "2"}
                    >
                      Delete
                    </Button>
                  </>
                );
              },
            },
          ]
        : []),
    ];
  }, [isAdmin]);

  const table = useReactTable({
    data: filteredData,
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
      pagination: {
        pageIndex: 0,
        pageSize: 10,
      },
    },
  });

  return (
    <div>
      <h2>Category Management</h2>

      <div className="d-flex mb-3 align-items-center gap-2">
  <Button variant="primary" onClick={() => openModal()}>
    Add Category
  </Button>

  <select
    className="form-select"
    style={{ maxWidth: 200 }}
    value={creatorFilter}
    onChange={(e) => setCreatorFilter(e.target.value)}
  >
    <option value="">All Creators</option>
    {uniqueCreators.map((creator) => (
      <option key={creator} value={creator}>
        {creator}
      </option>
    ))}
  </select>

  <div className="ms-auto" style={{ maxWidth: 200, minWidth: 150 }}>
    <input
      type="text"
      className="form-control"
      placeholder="Search..."
      value={globalFilter ?? ""}
      onChange={(e) => setGlobalFilter(e.target.value)}
    />
  </div>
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
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="text-center">
                  No categories found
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
            onChange={(e) => {
              table.setPageSize(Number(e.target.value));
            }}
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
          <Modal.Title>
            {editingCategory ? "Edit Category" : "Add Category"}
          </Modal.Title>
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
              />
              {formErrors.name && (
                <div className="invalid-feedback">{formErrors.name}</div>
              )}
            </div>
            <Button variant="primary" type="submit">
              {editingCategory ? "Update" : "Create"}
            </Button>
          </form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default CategoryManagement;
