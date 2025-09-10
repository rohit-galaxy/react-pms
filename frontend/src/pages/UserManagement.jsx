import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';

const UserManagement = () => {
  const [users, setUsers] = useState([]);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch (err) {
      toast.error('Failed to fetch users.');
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      await api.patch(`/users/${id}/status`, { status: currentStatus === '1' ? '2' : '1' });
      toast.success('User status updated');
      fetchUsers();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <>
      <h2>User Management</h2>
      <table className="table table-striped">
        <thead>
          <tr>
            <th>ID</th><th>Name</th><th>Email</th><th>Admin</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id} className={u.status === '2' ? 'table-danger' : ''}>
              <td>{u.id}</td>
              <td>{u.first_name} {u.last_name}</td>
              <td>{u.email}</td>
              <td>{u.is_admin ? 'Yes' : 'No'}</td>
              <td>{u.status === '1' ? 'Active' : 'Deleted'}</td>
              <td>
                <button className="btn btn-sm btn-warning"
                  onClick={() => toggleStatus(u.id, u.status)}>
                  {u.status === '1' ? 'Soft Delete' : 'Restore'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

export default UserManagement;
