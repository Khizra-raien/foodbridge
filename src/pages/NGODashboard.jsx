import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { useNavigate } from "react-router-dom";
import "./NGODashboard.css";

// Fix default marker icons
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

// ✅ SVG colored icons - always work!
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

const greenIcon = createColoredIcon("#16a34a"); // 🟢 Available
const greyIcon  = createColoredIcon("#6b7280"); // ⚫ Claimed
const blueIcon  = createColoredIcon("#2563eb"); // 🔵 You

// Calculate distance between 2 coordinates in km
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(1);
}

// Generate unique token
const generateToken = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let token = "FB-";
  for (let i = 0; i < 8; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
};

export default function NGODashboard() {
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [claimingId, setClaimingId] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [sortByDistance, setSortByDistance] = useState(false);
  const [claimedToken, setClaimedToken] = useState("");
  const [showTokenPopup, setShowTokenPopup] = useState(false);

  // Get user location
  const getUserLocation = () => {
    setLocationLoading(true);
    if (!navigator.geolocation) {
      setLocationError("❌ Geolocation not supported.");
      setLocationLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationLoading(false);
        setLocationError(null);
      },
      () => {
        setLocationError("❌ Location access denied. Please allow location.");
        setLocationLoading(false);
      }
    );
  };

  // Fetch all listings
  const fetchListings = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, "foodListings"));
    const data = snap.docs.map((d) => {
      const item = { id: d.id, ...d.data() };
      // ✅ If no coordinates assign random nearby coords
      if (!item.coordinates || !Array.isArray(item.coordinates)) {
        item.coordinates = [
          21.1458 + (Math.random() - 0.5) * 0.02,
          79.0882 + (Math.random() - 0.5) * 0.02,
        ];
      }
      return item;
    });
    setListings(data);
    setLoading(false);
  };

  // Claim food with token
  const handleClaim = async (id) => {
    setClaimingId(id);
    try {
      const token = generateToken();
      await updateDoc(doc(db, "foodListings", id), {
        status: "claimed",
        tokenId: token,
        claimedAt: new Date().toISOString(),
      });
      setClaimedToken(token);
      setShowTokenPopup(true);
      await fetchListings();
    } catch (err) {
      alert("❌ Error claiming food!");
    }
    setClaimingId(null);
  };

  useEffect(() => {
    getUserLocation();
    fetchListings();
  }, []);

  // Filter listings
  let filteredListings = listings.filter((f) =>
    filter === "all" ? true : f.status === filter
  );

  // Sort by distance
  if (sortByDistance && userLocation) {
    filteredListings = [...filteredListings].sort((a, b) => {
      const distA = a.coordinates
        ? getDistance(userLocation.lat, userLocation.lng, a.coordinates[0], a.coordinates[1])
        : 9999;
      const distB = b.coordinates
        ? getDistance(userLocation.lat, userLocation.lng, b.coordinates[0], b.coordinates[1])
        : 9999;
      return distA - distB;
    });
  }

  // Stats
  const availableCount = listings.filter((f) => f.status === "available").length;
  const claimedCount   = listings.filter((f) => f.status === "claimed").length;
  const totalMeals     = listings.reduce((acc, f) => acc + (parseInt(f.quantity) || 0), 0);

  return (
    <div className="ngo-page">

      {/* ===== TOKEN POPUP ===== */}
      {showTokenPopup && (
        <div className="token-overlay">
          <div className="token-popup">
            <div className="token-popup-icon">🎉</div>
            <h2>Food Claimed Successfully!</h2>
            <p>Show this token to the restaurant for verification</p>
            <div className="token-display">
              <span className="token-value">{claimedToken}</span>
            </div>
            <div className="token-instructions">
              <div className="token-step">
                <span>1️⃣</span>
                <p>Screenshot or note this token</p>
              </div>
              <div className="token-step">
                <span>2️⃣</span>
                <p>Go to restaurant and show token</p>
              </div>
              <div className="token-step">
                <span>3️⃣</span>
                <p>Restaurant verifies and hands over food</p>
              </div>
            </div>
            <button
              className="token-copy-btn"
              onClick={() => {
                navigator.clipboard.writeText(claimedToken);
                alert("✅ Token copied to clipboard!");
              }}
            >
              📋 Copy Token
            </button>
            <button
              className="token-close-btn"
              onClick={() => setShowTokenPopup(false)}
            >
              ✅ Got it! Close
            </button>
          </div>
        </div>
      )}

      {/* ===== NAVBAR ===== */}
      <nav className="ngo-navbar">
        <div className="ngo-navbar-logo">🌱 FoodBridge</div>
        <div className="ngo-navbar-links">
          <button onClick={() => navigate("/")}>Home</button>
          <button onClick={() => navigate("/login")}>Login</button>
          <button onClick={() => navigate("/restaurant")}>Restaurant Portal</button>
        </div>
      </nav>

      {/* ===== HERO ===== */}
      <div className="ngo-hero">
        <h1>🤝 NGO <span>Dashboard</span></h1>
        <p>Discover and claim surplus food available near you in Nagpur</p>
      </div>

      {/* ===== LOCATION BANNER ===== */}
      <div className="location-banner">
        {locationLoading && (
          <div className="loc-loading">⏳ Getting your location...</div>
        )}
        {locationError && (
          <div className="loc-error">
            <span>{locationError}</span>
            <button onClick={getUserLocation}>🔄 Try Again</button>
          </div>
        )}
        {userLocation && (
          <div className="loc-success">
            <span>✅ Location found! Showing distances from your position.</span>
            <span>📍 {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}</span>
          </div>
        )}
      </div>

      {/* ===== STATS ===== */}
      <div className="ngo-stats">
        {[
          { icon: "✅", number: availableCount,   label: "Available Now",  color: "#16a34a" },
          { icon: "🍱", number: `${totalMeals}+`, label: "Total Meals",    color: "#2563eb" },
          { icon: "🤝", number: claimedCount,      label: "Claimed So Far", color: "#7c3aed" },
        ].map((stat) => (
          <div className="ngo-stat-card" key={stat.label}>
            <div className="ngo-stat-icon">{stat.icon}</div>
            <div className="ngo-stat-number" style={{ color: stat.color }}>
              {stat.number}
            </div>
            <div className="ngo-stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* ===== MAP ===== */}
      <div className="ngo-map-section">
        <div className="ngo-map-card">
          <div className="ngo-map-header">
            <h3>🗺️ Live Food Pickup Map — Nagpur</h3>
            <div className="ngo-map-legend">
              <span>🟢 Available</span>
              <span>⚫ Claimed</span>
              <span>🔵 You</span>
            </div>
          </div>

          <MapContainer
            center={userLocation ? [userLocation.lat, userLocation.lng] : NAGPUR_CENTER}
            zoom={13}
            style={{ height: "420px", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; OpenStreetMap'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* ✅ Food Markers with SVG icons */}
            {listings.map((food) => (
              <Marker
                key={food.id}
                position={
                  Array.isArray(food.coordinates)
                    ? food.coordinates
                    : NAGPUR_CENTER
                }
                icon={food.status === "available" ? greenIcon : greyIcon}
              >
                <Popup>
                  <div style={{ minWidth: "200px", fontFamily: "Poppins, sans-serif" }}>
                    <h4 style={{
                      color: food.status === "available" ? "#16a34a" : "#9ca3af",
                      fontWeight: 800, fontSize: "16px", marginBottom: "8px"
                    }}>
                      {food.status === "available" ? "🟢" : "⚫"} {food.foodItem}
                    </h4>
                    <p style={{ margin: "4px 0", fontSize: "13px" }}>🏠 {food.restaurantName}</p>
                    <p style={{ margin: "4px 0", fontSize: "13px" }}>📦 {food.quantity}</p>
                    <p style={{ margin: "4px 0", fontSize: "13px" }}>📍 {food.location}</p>
                    <p style={{ margin: "4px 0", fontSize: "13px" }}>⏰ {food.pickupTime}</p>

                    {food.tokenId && (
                      <p style={{ margin: "8px 0", fontSize: "13px", fontWeight: 700, color: "#7c3aed" }}>
                        🎫 Token: {food.tokenId}
                      </p>
                    )}

                    {userLocation && food.coordinates && (
                      <p style={{ margin: "8px 0", fontSize: "13px", fontWeight: 700, color: "#2563eb" }}>
                        📏 {getDistance(
                          userLocation.lat, userLocation.lng,
                          food.coordinates[0], food.coordinates[1]
                        )} km from you
                      </p>
                    )}

                    <div style={{ marginTop: "8px" }}>
                      <span style={{
                        background: food.status === "available" ? "#dcfce7" : "#f3f4f6",
                        color: food.status === "available" ? "#16a34a" : "#9ca3af",
                        padding: "4px 12px", borderRadius: "20px",
                        fontSize: "12px", fontWeight: 700,
                      }}>
                        {food.status === "available" ? "✅ Available" : "⚫ Claimed"}
                      </span>
                    </div>

                    {food.status === "available" && (
                      <button
                        onClick={() => handleClaim(food.id)}
                        style={{
                          marginTop: "10px", width: "100%",
                          background: "linear-gradient(135deg, #16a34a, #22c55e)",
                          color: "white", border: "none", padding: "10px",
                          borderRadius: "8px", fontWeight: 700,
                          cursor: "pointer", fontFamily: "Poppins, sans-serif",
                          fontSize: "14px",
                        }}
                      >
                        🤝 Claim This Food
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* User Location Marker */}
            {userLocation && (
              <Marker
                position={[userLocation.lat, userLocation.lng]}
                icon={blueIcon}
              >
                <Popup>
                  <div style={{ fontFamily: "Poppins, sans-serif", fontWeight: 700, color: "#1d4ed8" }}>
                    📍 You are here!
                  </div>
                </Popup>
              </Marker>
            )}
          </MapContainer>
        </div>
      </div>

      {/* ===== FILTER + SORT ===== */}
      <div className="ngo-filter-section">
        {[
          { key: "all",       label: "📋 All" },
          { key: "available", label: "✅ Available" },
          { key: "claimed",   label: "⚫ Claimed" },
        ].map((f) => (
          <button
            key={f.key}
            className={`filter-btn ${filter === f.key ? "active" : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}

        {userLocation && (
          <button
            className={`filter-btn ${sortByDistance ? "active" : ""}`}
            onClick={() => setSortByDistance(!sortByDistance)}
          >
            📏 {sortByDistance ? "Sorted by Distance ✅" : "Sort by Distance"}
          </button>
        )}

        <button className="refresh-btn" onClick={fetchListings}>
          🔄 Refresh
        </button>
      </div>

      {/* ===== FOOD CARDS ===== */}
      <div className="ngo-cards-section">
        {loading ? (
          <div className="loading-state">⏳ Loading food listings...</div>
        ) : (
          <div className="ngo-cards-grid">
            {filteredListings.length === 0 ? (
              <div className="empty-cards">
                😕 No {filter !== "all" ? filter : ""} listings found
              </div>
            ) : (
              filteredListings.map((food) => {
                const distance =
                  userLocation && food.coordinates
                    ? getDistance(
                        userLocation.lat, userLocation.lng,
                        food.coordinates[0], food.coordinates[1]
                      )
                    : null;

                return (
                  <div
                    key={food.id}
                    className={`ngo-food-card ${food.status === "claimed" ? "claimed" : ""}`}
                  >
                    <div className="ngo-card-header">
                      <div className="ngo-card-title">🍽️ {food.foodItem}</div>
                      <span style={{
                        background: food.status === "available" ? "#dcfce7" : "#f3f4f6",
                        color: food.status === "available" ? "#16a34a" : "#9ca3af",
                        padding: "4px 12px", borderRadius: "50px",
                        fontSize: "11px", fontWeight: 700,
                      }}>
                        {food.status === "available" ? "✅ Available" : "⚫ Claimed"}
                      </span>
                    </div>

                    <p className="ngo-card-info">🏠 {food.restaurantName}</p>
                    <p className="ngo-card-info">📦 {food.quantity}</p>
                    <p className="ngo-card-info">📍 {food.location}</p>
                    <p className="ngo-card-info">⏰ Pickup: {food.pickupTime}</p>

                    {/* Distance Badge */}
                    {distance && (
                      <div className={`distance-badge ${
                        distance <= 1 ? "dist-close" :
                        distance <= 3 ? "dist-near" : "dist-far"
                      }`}>
                        {distance <= 1
                          ? `🟢 ${distance} km — Very Close!`
                          : distance <= 3
                          ? `🟡 ${distance} km — Nearby`
                          : `🔴 ${distance} km away`}
                      </div>
                    )}

                    {/* Token Box */}
                    {food.status === "claimed" && food.tokenId && (
                      <div className="token-box">
                        <p className="token-label">🎫 Verification Token</p>
                        <p className="token-id">{food.tokenId}</p>
                        <p className="token-hint">Show this to restaurant</p>
                      </div>
                    )}

                    {/* Claim Button */}
                    {food.status === "available" ? (
                      <button
                        className="ngo-claim-btn"
                        onClick={() => handleClaim(food.id)}
                        disabled={claimingId === food.id}
                      >
                        {claimingId === food.id ? "⏳ Claiming..." : "🤝 Claim This Food"}
                      </button>
                    ) : (
                      <div className="ngo-claimed-tag">⚫ Already Claimed</div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* ===== FOOTER ===== */}
      <footer className="ngo-footer">
        <p>🌱 FoodBridge</p>
        <p>From leftovers to lives — Made with ❤️ in Nagpur</p>
      </footer>

    </div>
  );
}