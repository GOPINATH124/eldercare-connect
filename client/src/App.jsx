import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StyleguidePage } from './pages/StyleguidePage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route path="*" element={<Navigate to="/styleguide" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
