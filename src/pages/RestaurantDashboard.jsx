import { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, addDoc, getDocs, Timestamp } from "firebase/firestore";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { useNavigate } from "react-router-dom";
import "./RestaurantDashboard.css";

// Fix broken marker icons
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const NAGPUR_LOCATIONS = [
  { label: "Dharampeth, Nagpur",  coords: [21.1458, 79.0882] },
  { label: "Sitabuldi, Nagpur",   coords: [21.1500, 79.0800] },
  { label: "Sadar, Nagpur",       coords: [21.1539, 79.0845] },
  { label: "Ramdaspeth, Nagpur",  coords: [21.1420, 79.0900] },
  { label: "Manewada, Nagpur",    coords: [21.1200, 79.1100] },
  { label: "Wardha Road, Nagpur", coords: [21.1100, 79.0750] },
  { label: "Laxmi Nagar, Nagpur", coords: [21.1480, 79.1020] },
];

const NAGPUR_CENTER = [21.1458, 79.0882];

export default function RestaurantDashboard() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
  restaurantName: "",
  foodItem: "",
  quantity: "",
  pickupHour: "",
  pickupMinute: "",
  pickupAmPm: "",
  location: "",  // ← now empty for manual input
});
  const [listings, setListings] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchListings = async () => {
    const snap = await getDocs(collection(db, "foodListings"));
    setListings(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
  };

  useEffect(() => {
    fetchListings();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

 const handleSubmit = async () => {
  if (
    !form.restaurantName ||
    !form.foodItem ||
    !form.quantity ||
    !form.pickupHour ||
    !form.pickupMinute ||
    !form.pickupAmPm ||
    !form.location
  ) {
    alert("⚠️ Please fill all fields!");
    return;
  }

  // Combine time into readable format e.g. "08:30 PM"
  const pickupTime = `${form.pickupHour}:${form.pickupMinute} ${form.pickupAmPm}`;

  setLoading(true);
  try {
    await addDoc(collection(db, "foodListings"), {
      restaurantName: form.restaurantName,
      foodItem: form.foodItem,
      quantity: form.quantity,
      pickupTime: pickupTime,  // ← saves as "08:30 PM"
      location: form.location,
      status: "available",
      coordinates: NAGPUR_CENTER, // default coords
      postedAt: Timestamp.now(),
    });

    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
    setForm({
      restaurantName: "",
      foodItem: "",
      quantity: "",
      pickupHour: "",
      pickupMinute: "",
      pickupAmPm: "",
      location: "",
    });
    fetchListings();
  } catch (err) {
    alert("❌ Error! Check Firebase config.");
  }
  setLoading(false);
};

  return (
    <div className="restaurant-page">

      {/* ===== NAVBAR ===== */}
      <nav className="rest-navbar">
        <div className="rest-navbar-logo">🌱 FoodBridge</div>
        <div className="rest-navbar-links">
          <button onClick={() => navigate("/")}>Home</button>
          <button onClick={() => navigate("/ngo")}>NGO Portal</button>
        </div>
      </nav>

      {/* ===== HERO ===== */}
      <div className="rest-hero">
        <h1>🍽️ Restaurant <span>Dashboard</span></h1>
        <p>Post your surplus food and help feed those in need across Nagpur</p>
      </div>

      {/* ===== FORM + MAP SIDE BY SIDE ===== */}
      <div className="rest-content">

        {/* FORM CARD */}
        <div className="form-card">
          <h2>📤 Post Surplus Food</h2>

          {submitted && (
            <div className="success-banner">
              ✅ Food posted successfully! NGOs can now see it.
            </div>
          )}

          <div className="form-group">
            <label>🏠 Restaurant Name</label>
            <input
              type="text"
              name="restaurantName"
              value={form.restaurantName}
              onChange={handleChange}
              placeholder="e.g. Hotel Ashoka Nagpur"
            />
          </div>

          <div className="form-group">
            <label>🍱 Food Item</label>
            <input
              type="text"
              name="foodItem"
              value={form.foodItem}
              onChange={handleChange}
              placeholder="e.g. Rice & Dal, Chapati, Biryani"
            />
          </div>

          <div className="form-group">
            <label>📦 Quantity</label>
            <input
              type="text"
              name="quantity"
              value={form.quantity}
              onChange={handleChange}
              placeholder="e.g. 20 plates, 5 kg"
            />
          </div>

          {/* Pickup Time - AM/PM format */}
<div className="form-group">
  <label>⏰ Pickup Time</label>
  <div className="time-row">
    <select
      name="pickupHour"
      value={form.pickupHour || ""}
      onChange={handleChange}
    >
      <option value="">Hour</option>
      {[...Array(12)].map((_, i) => (
        <option key={i+1} value={String(i+1).padStart(2,"0")}>
          {String(i+1).padStart(2,"0")}
        </option>
      ))}
    </select>

    <select
      name="pickupMinute"
      value={form.pickupMinute || ""}
      onChange={handleChange}
    >
      <option value="">Min</option>
      {["00","15","30","45"].map((m) => (
        <option key={m} value={m}>{m}</option>
      ))}
    </select>

    <select
      name="pickupAmPm"
      value={form.pickupAmPm || ""}
      onChange={handleChange}
    >
      <option value="">AM/PM</option>
      <option value="AM">AM</option>
      <option value="PM">PM</option>
    </select>
  </div>
</div>

         {/* Location - Manual text input */}
<div className="form-group">
  <label>📍 Restaurant Location</label>
  <input
    type="text"
    name="location"
    value={form.location}
    onChange={handleChange}
    placeholder="e.g. Shop 5, MG Road, Dharampeth, Nagpur"
  />
  <small className="location-hint">
    📌 Enter your full address so NGOs can find you easily
  </small>
</div>

          <button
            className="submit-btn"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "⏳ Posting..." : "📤 Post Food Listing"}
          </button>
        </div>

        {/* MAP CARD */}
        <div className="map-card">
          <div className="map-header">
            <h3>🗺️ Live Food Map — Nagpur</h3>
            <span className="map-badge">🔴 LIVE</span>
          </div>
          <MapContainer
            center={NAGPUR_CENTER}
            zoom={13}
            style={{ height: "480px", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; OpenStreetMap'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {listings
              .filter((f) => f.status === "available")
              .map((food) => (
                <Marker
                  key={food.id}
                  position={food.coordinates || NAGPUR_CENTER}
                >
                  <Popup>
                    <div style={{ minWidth: "180px", fontFamily: "Poppins, sans-serif" }}>
                      <h4 style={{ color: "#16a34a", fontWeight: 800 }}>
                        🍽️ {food.foodItem}
                      </h4>
                      <p>🏠 {food.restaurantName}</p>
                      <p>📦 {food.quantity}</p>
                      <p>📍 {food.location}</p>
                      <p>⏰ {food.pickupTime}</p>
                      <span style={{
                        background: "#dcfce7",
                        color: "#16a34a",
                        padding: "3px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}>
                        ✅ Available
                      </span>
                    </div>
                  </Popup>
                </Marker>
              ))}
          </MapContainer>
        </div>

      </div>

      {/* ===== RECENT LISTINGS TABLE ===== */}
      <div className="listings-section">
        <div className="listings-card">
          <h3>📋 Your Recent Listings</h3>
          {listings.length === 0 ? (
            <div className="empty-state">
              😕 No listings yet. Post your first food listing above!
            </div>
          ) : (
            <table className="listings-table">
  <thead>
    <tr>
      <th>Food Item</th>
      <th>Restaurant</th>
      <th>Quantity</th>
      <th>Location</th>
      <th>Pickup</th>
      <th>Token ID</th>
      <th>Status</th>
    </tr>
  </thead>
  <tbody>
    {listings.map((food) => (
      <tr key={food.id}>
        <td><strong>{food.foodItem}</strong></td>
        <td>{food.restaurantName}</td>
        <td>{food.quantity}</td>
        <td>{food.location}</td>
        <td>{food.pickupTime}</td>
        <td>
          {food.tokenId ? (
            <span className="token-cell">{food.tokenId}</span>
          ) : (
            <span style={{ color: "#9ca3af" }}>—</span>
          )}
        </td>
        <td>
          <span className={
            food.status === "available"
              ? "badge-available"
              : "badge-claimed"
          }>
            {food.status === "available" ? "✅ Available" : "❌ Claimed"}
          </span>
        </td>
      </tr>
    ))}
  </tbody>
</table>
          )}
        </div>
      </div>

      {/* ===== FOOTER ===== */}
      <footer className="rest-footer">
        <p>🌱 FoodBridge</p>
        <p>From leftovers to lives — Made with ❤️ in Nagpur</p>
      </footer>

    </div>
  );
}