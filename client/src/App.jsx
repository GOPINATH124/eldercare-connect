import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StyleguidePage } from './pages/StyleguidePage';
import { Login } from './pages/Login';
import { Register } from './pages/Register';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
