import { ToastContainer } from 'react-toastify';

const ToastContainerWrapper = () => {
  return (
    <ToastContainer position="top-right" autoClose={3000} hideProgressBar closeOnClick pauseOnHover />
  );
};

export default ToastContainerWrapper;
