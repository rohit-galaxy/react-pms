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
import Swal from "sweetalert2";
import AuthContext from "../components/AuthContext";
import { Modal, Button } from "react-bootstrap";

const UserManagement = () => {
  const { auth } = useContext(AuthContext);
  const isAdmin = auth.user?.is_admin ?? false;

  const [users, setUsers] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    is_admin: false,
  });
  const [formErrors, setFormErrors] = useState({});
  const [showModal, setShowModal] = useState(false);

  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await api.get("/users");
      setUsers(res.data);
    } catch {
      toast.error("Failed to fetch users.");
    }
  };

  const openModal = (user = null) => {
    setFormErrors({});
    if (user) {
      setEditingUser(user);
      setFormData({
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_admin: user.is_admin,
      });
    } else {
      setEditingUser(null);
      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        is_admin: false,
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
    setFormData({
      first_name: "",
      last_name: "",
      email: "",
      is_admin: false,
    });
    setFormErrors({});
  };

  const validateEmail = async (email, excludeId = null) => {
    try {
      const res = await api.get("/users/check-email", {
        params: { email, exclude_id: excludeId },
      });
      return !res.data.exists;
    } catch {
      return true;
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});

    const { first_name, last_name, email } = formData;

    // Basic validation
    if (!first_name || first_name.length < 2) {
      setFormErrors((err) => ({ ...err, first_name: "First name is required" }));
      return;
    }

    if (!last_name || last_name.length < 2) {
      setFormErrors((err) => ({ ...err, last_name: "Last name is required" }));
      return;
    }

    if (!email || !email.includes("@")) {
      setFormErrors((err) => ({ ...err, email: "Valid email required" }));
      return;
    }

    const isUnique = await validateEmail(email, editingUser?.id);
    if (!isUnique) {
      setFormErrors((err) => ({ ...err, email: "Email already in use" }));
      return;
    }

    try {
      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, formData);
        toast.success("User updated");
      } else {
        await api.post("/users", formData);
        toast.success("User created");
      }
      await fetchUsers();
      closeModal();
    } catch (err) {
      toast.error("Failed to save user");
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to change this user's status?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, change it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      const newStatus = currentStatus === "1" ? "0" : "1";
      await api.patch(`/users/${id}/status`, { status: newStatus });
      toast.success("User status updated");
      fetchUsers();
    } catch {
      toast.error("Failed to update status.");
    }
  };

  const softDeleteUser = async (id) => {
    const confirmed = await Swal.fire({
      title: "Are you sure?",
      text: "This will soft delete the user account.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel",
    });

    if (!confirmed.isConfirmed) return;

    try {
      await api.patch(`/users/${id}/soft-delete`);
      toast.success("User soft deleted");
      fetchUsers();
    } catch {
      toast.error("Failed to delete user");
    }
  };

  const columns = useMemo(() => [
    { header: "ID", accessorKey: "id" },
    {
      header: "Name",
      cell: ({ row }) => `${row.original.first_name} ${row.original.last_name}`,
    },
    { header: "Email", accessorKey: "email" },
    {
      header: "Admin",
      cell: ({ row }) => (row.original.is_admin ? "Yes" : "No"),
    },
    {
  header: "Status",
  cell: ({ row }) => {
    const u = row.original;
    if (u.status === "2") return <span className="text-danger">Deleted</span>;
    return (
      <div className="form-check form-switch">
        <input
          type="checkbox"
          className="form-check-input"
          id={`toggle-${u.id}`}
          checked={u.status === "1"}
          onChange={() => toggleStatus(u.id, u.status)}
          disabled={!isAdmin}
        />
        <label className="form-check-label" htmlFor={`toggle-${u.id}`}>
          {u.status === "1" ? "Active" : "Inactive"}
        </label>
      </div>
    );
  },
},

    ...(isAdmin
      ? [{
          header: "Actions",
          cell: ({ row }) => {
            const u = row.original;
            return (
              <>
                <Button
                  size="sm"
                  variant="info"
                  onClick={() => openModal(u)}
                  disabled={u.status === "2"}
                  className="me-2"
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => softDeleteUser(u.id)}
                  disabled={u.status === "2"}
                >
                  Delete
                </Button>
              </>
            );
          },
        }]
      : []),
  ], [isAdmin]);

  const table = useReactTable({
    data: users,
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
  });

  return (
    <div>
      <h2>User Management</h2>

      <div className="d-flex mb-3">
        <div className="me-auto">
          <Button variant="primary" onClick={() => openModal()} disabled={!isAdmin}>
            Add User
          </Button>
        </div>
        <div>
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
                    style={{ cursor: header.column.getCanSort() ? "pointer" : "default" }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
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
                  No users found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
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
          </strong>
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

      {/* Modal */}
      <Modal show={showModal} onHide={closeModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingUser ? "Edit User" : "Add User"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label">First Name*</label>
              <input
                type="text"
                name="first_name"
                className={`form-control ${formErrors.first_name ? "is-invalid" : ""}`}
                value={formData.first_name}
                onChange={handleChange}
              />
              {formErrors.first_name && (
                <div className="invalid-feedback">{formErrors.first_name}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label">Last Name*</label>
              <input
                type="text"
                name="last_name"
                className={`form-control ${formErrors.last_name ? "is-invalid" : ""}`}
                value={formData.last_name}
                onChange={handleChange}
              />
              {formErrors.last_name && (
                <div className="invalid-feedback">{formErrors.last_name}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label">Email*</label>
              <input
                type="email"
                name="email"
                className={`form-control ${formErrors.email ? "is-invalid" : ""}`}
                value={formData.email}
                onChange={handleChange}
              />
              {formErrors.email && (
                <div className="invalid-feedback">{formErrors.email}</div>
              )}
            </div>

            <div className="form-check mb-3">
              <input
                type="checkbox"
                name="is_admin"
                className="form-check-input"
                id="isAdmin"
                checked={formData.is_admin}
                onChange={handleChange}
              />
              <label className="form-check-label" htmlFor="isAdmin">
                Admin User
              </label>
            </div>

            <Button type="submit" variant="primary">
              {editingUser ? "Update" : "Create"}
            </Button>
          </form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default UserManagement;
