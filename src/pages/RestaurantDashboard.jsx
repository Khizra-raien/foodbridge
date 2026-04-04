import { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, addDoc, getDocs, Timestamp } from "firebase/firestore";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { useNavigate } from "react-router-dom";
import "./RestaurantDashboard.css";

// Fix marker icons
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const NAGPUR_CENTER = [21.1458, 79.0882];

function createColoredIcon(color) {
  const svgIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="25" height="41">
      <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z"
        fill="${color}" stroke="white" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="5" fill="white" opacity="0.9"/>
    </svg>
  `;
  return L.divIcon({
    html: svgIcon,
    className: "",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });
}

const availableIcon = createColoredIcon("#16a34a");

async function getCoordinates(address) {
  try {
    const query = encodeURIComponent(address + ", India");
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`,
      {
        headers: {
          "Accept-Language": "en",
          "User-Agent": "FoodBridge-App"
        }
      }
    );
    const data = await response.json();
    if (data && data.length > 0) {
      return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
    }
    return null;
  } catch (err) {
    console.error("Geocoding error:", err);
    return null;
  }
}

export default function RestaurantDashboard() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    restaurantName: "",
    phoneNumber: "",        // ✅ NEW
    foodItem: "",
    quantity: "",
    pickupHour: "",
    pickupMinute: "",
    pickupAmPm: "",
    location: "",
  });

  const [listings, setListings] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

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
      !form.phoneNumber ||                // ✅ NEW validation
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

    // ✅ Basic phone validation
    const phoneRegex = /^[0-9]{10}$/;
    if (!phoneRegex.test(form.phoneNumber)) {
      alert("⚠️ Please enter a valid 10-digit phone number!");
      return;
    }

    const pickupTime = `${form.pickupHour}:${form.pickupMinute} ${form.pickupAmPm}`;

    setLoading(true);
    setSuccess("📍 Getting location coordinates...");

    try {
      const coords = await getCoordinates(form.location);

      await addDoc(collection(db, "foodListings"), {
        restaurantName: form.restaurantName,
        phoneNumber: form.phoneNumber,      // ✅ NEW
        foodItem: form.foodItem,
        quantity: form.quantity,
        pickupTime: pickupTime,
        location: form.location,
        status: "available",
        coordinates: coords || NAGPUR_CENTER,
        postedAt: Timestamp.now(),
      });

      setSubmitted(true);
      setSuccess("");
      setTimeout(() => setSubmitted(false), 3000);
      setForm({
        restaurantName: "",
        phoneNumber: "",                    // ✅ NEW reset
        foodItem: "",
        quantity: "",
        pickupHour: "",
        pickupMinute: "",
        pickupAmPm: "",
        location: "",
      });
      fetchListings();
    } catch (err) {
      alert("❌ Error posting food!");
      setSuccess("");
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
          <button onClick={() => navigate("/login")}>Login</button>
          <button onClick={() => navigate("/ngo")}>NGO Portal</button>
        </div>
      </nav>

      {/* ===== HERO ===== */}
      <div className="rest-hero">
        <h1>🍽️ Restaurant <span>Dashboard</span></h1>
        <p>Post your surplus food and help feed those in need across Nagpur</p>
      </div>

      {/* ===== FORM + MAP ===== */}
      <div className="rest-content">

        {/* FORM */}
        <div className="form-card">
          <h2>📤 Post Surplus Food</h2>

          {submitted && (
            <div className="success-banner">
              ✅ Food posted successfully! NGOs can now see it.
            </div>
          )}

          {success && (
            <div className="geocoding-status">{success}</div>
          )}

          <div className="form-group">
            <label>🏠 Restaurant Name</label>
            <input
              type="text"
              name="restaurantName"
              value={form.restaurantName}
              onChange={handleChange}
              placeholder="e.g. Hotel Ashoka"
            />
          </div>

          {/* ✅ NEW: Phone Number Field */}
          <div className="form-group phone-group">
            <label>📞 Contact Phone Number</label>
            <div className="phone-input-wrapper">
              <span className="phone-prefix">+91</span>
              <input
                type="tel"
                name="phoneNumber"
                value={form.phoneNumber}
                onChange={handleChange}
                placeholder="e.g. 9876543210"
                maxLength={10}
                className="phone-input"
              />
            </div>
            <small className="phone-hint">
              📲 NGOs will use this number to coordinate pickup
            </small>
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

          <div className="form-group">
            <label>⏰ Pickup Time</label>
            <div className="time-row">
              <select name="pickupHour" value={form.pickupHour} onChange={handleChange}>
                <option value="">Hour</option>
                {[...Array(12)].map((_, i) => (
                  <option key={i+1} value={String(i+1).padStart(2,"0")}>
                    {String(i+1).padStart(2,"0")}
                  </option>
                ))}
              </select>

              <select name="pickupMinute" value={form.pickupMinute} onChange={handleChange}>
                <option value="">Min</option>
                {["00","15","30","45"].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>

              <select name="pickupAmPm" value={form.pickupAmPm} onChange={handleChange}>
                <option value="">AM/PM</option>
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>📍 Restaurant Location</label>
            <input
              type="text"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g. Jafar Nagar, Nagpur"
            />
            <small className="location-hint">
              📌 Enter area + city for accurate map location
            </small>
          </div>

          {form.location && form.location.length > 5 && (
            <div className="location-preview">
              <p className="location-preview-text">
                🔍 Will search: <strong>{form.location}, India</strong>
              </p>
            </div>
          )}

          <button
            className="submit-btn"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "📍 Getting location & posting..." : "📤 Post Food Listing"}
          </button>
        </div>

        {/* MAP */}
        <div className="map-card">
          <div className="map-header">
            <h3>🗺️ Live Food Map</h3>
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
                  position={
                    Array.isArray(food.coordinates)
                      ? food.coordinates
                      : NAGPUR_CENTER
                  }
                  icon={availableIcon}
                >
                  <Popup>
                    <div style={{ minWidth: "180px", fontFamily: "Poppins, sans-serif" }}>
                      <h4 style={{ color: "#16a34a", fontWeight: 800 }}>
                        🍽️ {food.foodItem}
                      </h4>
                      <p>🏠 {food.restaurantName}</p>
                      <p>📞 {food.phoneNumber}</p>     {/* ✅ NEW in popup */}
                      <p>📦 {food.quantity}</p>
                      <p>📍 {food.location}</p>
                      <p>⏰ {food.pickupTime}</p>
                      <span style={{
                        background: "#dcfce7", color: "#16a34a",
                        padding: "3px 10px", borderRadius: "20px",
                        fontSize: "12px", fontWeight: 700,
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

      {/* ===== TABLE ===== */}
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
                  <th>Phone</th>               {/* ✅ NEW column */}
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
                    <td>{food.phoneNumber ? `+91 ${food.phoneNumber}` : <span style={{ color: "#9ca3af" }}>—</span>}</td>   {/* ✅ NEW */}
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