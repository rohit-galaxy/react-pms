import React, { useEffect, useRef, useContext, useState } from 'react';
import $ from 'jquery';
import 'jquery-validation';
import { useNavigate } from 'react-router-dom';
import { login } from '../services/authService';
import { toast } from 'react-toastify';
import AuthContext from '../components/AuthContext';

const LoginPage = () => {
  const navigate = useNavigate();
  const formRef = useRef();
  const { auth, login: doLogin } = useContext(AuthContext);

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  useEffect(() => {
    if (auth.user) {
      navigate('/');
    }

    $(formRef.current).validate({
      rules: {
        email: { required: true, email: true },
        password: { required: true }
      },
      errorClass: 'text-danger',
      errorPlacement: function (error, element) {
        error.insertAfter(element);
      },
    });
  }, []);

  const handleChange = e => {
    setFormData({...formData, [e.target.name]: e.target.value});
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  if (!$(formRef.current).valid()) return;

  try {
    const response = await login({
      email: formData.email,
      password: formData.password
    });

    // Let AuthContext handle saving to state + localStorage
    doLogin(response.data.user, response.data.access_token);

    toast.success('Login successful!');
    navigate('/');
  } catch (err) {
    toast.error('Invalid email or password.');
  }
};

  return (
    <div className="row justify-content-center">
      <div className="col-md-6">
        <h2>Login</h2>
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="email" className="form-label">Email</label>
            <input type="email" name="email" id="email" className="form-control" value={formData.email}
              onChange={handleChange} />
          </div>
          <div className="mb-3">
            <label htmlFor="password" className="form-label">Password</label>
            <input type="password" name="password" id="password" className="form-control" value={formData.password}
              onChange={handleChange} />
          </div>
          <button type="submit" className="btn btn-primary">Login</button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;