import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import RestaurantDashboard from "./pages/RestaurantDashboard";
import NGODashboard from "./pages/NGODashboard";

import ProtectedRoute from "./ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* PUBLIC PAGES */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />

        {/* RESTAURANT PORTAL */}
        <Route
          path="/restaurant"
          element={
            <ProtectedRoute allowedType="restaurant">
              <RestaurantDashboard />
            </ProtectedRoute>
          }
        />

        {/* NGO PORTAL */}
        <Route
          path="/ngo"
          element={
            <ProtectedRoute allowedType="ngo">
              <NGODashboard />
            </ProtectedRoute>
          }
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;