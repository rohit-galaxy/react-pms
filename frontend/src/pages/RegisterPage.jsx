import React, { useEffect, useRef, useContext, useState } from 'react';
import $ from 'jquery';
import 'jquery-validation';
import { useNavigate } from 'react-router-dom';
import { register } from '../services/authService';
import { toast } from 'react-toastify';
import AuthContext from '../components/AuthContext';

const RegisterPage = () => {
  const navigate = useNavigate();
  const formRef = useRef();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm_password: '',
  });

  const { auth } = useContext(AuthContext);

  useEffect(() => {
    if(auth.user) {
      navigate('/');
    }

    $(formRef.current).validate({
      rules: {
        first_name: { required: true },
        last_name: { required: true },
        email: { required: true, email: true },
        password: { required: true, minlength: 6 },
        confirm_password: { required: true, equalTo: '#password' },
      },
      messages: {
        confirm_password: {
          equalTo: "Passwords must match"
        }
      },
      errorClass: 'text-danger',
      errorPlacement: function(error, element) {
        error.insertAfter(element);
      }
    });
  }, []);

  const handleChange = e => {
    setFormData({...formData, [e.target.name]: e.target.value});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if(!$(formRef.current).valid()) return;

    const payload = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      email: formData.email,
      password: formData.password,
    };

    try {
      await register(payload);
      toast.success('Registration successful! Please login.');
      navigate('/login');
    } catch (err) {
      if(err.response && err.response.status === 409){
        toast.error('Email already registered.');
      } else {
        toast.error('Registration failed.');
      }
    }
  };

  return (
    <div className="row justify-content-center">
      <div className="col-md-6">
        <h2>Register</h2>
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="first_name" className="form-label">First Name</label>
            <input type="text" id="first_name" name="first_name" className="form-control" value={formData.first_name} onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="last_name" className="form-label">Last Name</label>
            <input type="text" id="last_name" name="last_name" className="form-control" value={formData.last_name} onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="email" className="form-label">Email</label>
            <input type="email" id="email" name="email" className="form-control" value={formData.email} onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="password" className="form-label">Password</label>
            <input type="password" id="password" name="password" className="form-control" value={formData.password} onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="confirm_password" className="form-label">Confirm Password</label>
            <input type="password" id="confirm_password" name="confirm_password" className="form-control" value={formData.confirm_password} onChange={handleChange} />
          </div>
          <button type="submit" className="btn btn-primary">Register</button>
        </form>
      </div>
    </div>
  );
};

export default RegisterPage;
