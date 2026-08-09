import { useEffect, useState } from "react";
import { db } from "../firebase";

import {
  collection,
  getDocs,
  doc,
  updateDoc,
  Timestamp,
} from "firebase/firestore";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from "react-leaflet";

import L from "leaflet";
import { useNavigate } from "react-router-dom";

import "./NGODashboard.css";

// ======================================================
// FIX LEAFLET DEFAULT MARKER ICONS
// ======================================================

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// ======================================================
// CONSTANTS
// ======================================================

const NAGPUR_CENTER = [21.1458, 79.0882];

// ======================================================
// CREATE COLORED MAP ICON
// ======================================================

function createColoredIcon(color) {
  const svgIcon = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 36"
      width="25"
      height="41"
    >
      <path
        d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z"
        fill="${color}"
        stroke="white"
        stroke-width="1.5"
      />

      <circle
        cx="12"
        cy="12"
        r="5"
        fill="white"
        opacity="0.9"
      />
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

// ======================================================
// MAP ICONS
// ======================================================

const greenIcon = createColoredIcon("#16a34a");
const greyIcon = createColoredIcon("#6b7280");
const blueIcon = createColoredIcon("#2563eb");

// ======================================================
// CHECK WHETHER FOOD IS EXPIRED
// ======================================================

function isFoodExpired(food) {
  if (!food || !food.expiresAt) {
    return false;
  }

  try {
    let expiryDate;

    // Firestore Timestamp
    if (typeof food.expiresAt.toDate === "function") {
      expiryDate = food.expiresAt.toDate();
    }

    // JavaScript Date
    else if (food.expiresAt instanceof Date) {
      expiryDate = food.expiresAt;
    }

    // String / number fallback
    else {
      expiryDate = new Date(food.expiresAt);
    }

    if (isNaN(expiryDate.getTime())) {
      return false;
    }

    return expiryDate.getTime() <= Date.now();
  } catch (error) {
    console.error("Expiry check error:", error);
    return false;
  }
}

// ======================================================
// FORMAT EXPIRY DATE
// ======================================================

function formatExpiryDate(expiresAt) {
  if (!expiresAt) {
    return "Not set";
  }

  try {
    let date;

    if (typeof expiresAt.toDate === "function") {
      date = expiresAt.toDate();
    } else {
      date = new Date(expiresAt);
    }

    if (isNaN(date.getTime())) {
      return "Invalid date";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch (error) {
    return "Invalid date";
  }
}

// ======================================================
// DISTANCE CALCULATION
// ======================================================

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) *
      Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c =
    2 *
    Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    );

  return (R * c).toFixed(1);
}

// ======================================================
// GENERATE TOKEN
// ======================================================

const generateToken = () => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let token = "FB-";

  for (let i = 0; i < 8; i++) {
    token += chars.charAt(
      Math.floor(
        Math.random() * chars.length
      )
    );
  }

  return token;
};

// ======================================================
// MAIN COMPONENT
// ======================================================

export default function NGODashboard() {
  const navigate = useNavigate();

  // ====================================================
  // STATES
  // ====================================================

  const [listings, setListings] = useState([]);

  const [loading, setLoading] =
    useState(true);

  const [filter, setFilter] =
    useState("all");

  const [claimingId, setClaimingId] =
    useState(null);

  const [userLocation, setUserLocation] =
    useState(null);

  const [locationError, setLocationError] =
    useState(null);

  const [locationLoading, setLocationLoading] =
    useState(false);

  const [sortByDistance, setSortByDistance] =
    useState(false);

  const [claimedToken, setClaimedToken] =
    useState("");

  const [showTokenPopup, setShowTokenPopup] =
    useState(false);

  // This forces the page to re-check expiry
  // every second.
  const [currentTime, setCurrentTime] =
    useState(Date.now());

  // ====================================================
  // LIVE CLOCK
  // ====================================================

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  // ====================================================
  // GET USER LOCATION
  // ====================================================

  const getUserLocation = () => {
    setLocationLoading(true);

    if (!navigator.geolocation) {
      setLocationError(
        "❌ Geolocation is not supported by your browser."
      );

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
        setLocationError(
          "❌ Location access denied. Please allow location."
        );

        setLocationLoading(false);
      }
    );
  };

  // ====================================================
  // FETCH LISTINGS FROM FIREBASE
  // ====================================================

  const fetchListings = async () => {
    try {
      setLoading(true);

      const snap = await getDocs(
        collection(db, "foodListings")
      );

      const data = snap.docs.map((d) => {
        const item = {
          id: d.id,
          ...d.data(),
        };

        // If coordinates don't exist
        // use Nagpur center.
        if (
          !item.coordinates ||
          !Array.isArray(item.coordinates)
        ) {
          item.coordinates =
            NAGPUR_CENTER;
        }

        return item;
      });

      setListings(data);
    } catch (error) {
      console.error(
        "Error fetching food listings:",
        error
      );

      alert(
        "❌ Could not load food listings."
      );
    } finally {
      setLoading(false);
    }
  };

  // ====================================================
  // INITIAL LOAD
  // ====================================================

  useEffect(() => {
    getUserLocation();
    fetchListings();
  }, []);

  // ====================================================
  // CLAIM FOOD
  // ====================================================

  const handleClaim = async (id) => {
    setClaimingId(id);

    try {
      // -----------------------------------------------
      // GET LATEST DATA FROM FIREBASE
      // -----------------------------------------------

      const snap = await getDocs(
        collection(db, "foodListings")
      );

      const latestFood = snap.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .find((food) => food.id === id);

      // -----------------------------------------------
      // FOOD NOT FOUND
      // -----------------------------------------------

      if (!latestFood) {
        alert(
          "❌ This food listing no longer exists."
        );

        setClaimingId(null);
        return;
      }

      // -----------------------------------------------
      // CHECK IF ALREADY CLAIMED
      // -----------------------------------------------

      if (
        latestFood.status !==
        "available"
      ) {
        alert(
          "❌ This food has already been claimed."
        );

        await fetchListings();

        setClaimingId(null);
        return;
      }

      // -----------------------------------------------
      // CHECK EXPIRY AGAIN
      // -----------------------------------------------

      if (isFoodExpired(latestFood)) {
        alert(
          "⏰ Sorry! This food has expired and cannot be claimed."
        );

        await fetchListings();

        setClaimingId(null);
        return;
      }

      // -----------------------------------------------
      // GENERATE TOKEN
      // -----------------------------------------------

      const token = generateToken();

      // -----------------------------------------------
      // UPDATE FIREBASE
      // -----------------------------------------------

      await updateDoc(
        doc(db, "foodListings", id),
        {
          status: "claimed",
          tokenId: token,
          claimedAt: Timestamp.now(),
        }
      );

      // -----------------------------------------------
      // SHOW TOKEN
      // -----------------------------------------------

      setClaimedToken(token);

      setShowTokenPopup(true);

      // -----------------------------------------------
      // REFRESH LISTINGS
      // -----------------------------------------------

      await fetchListings();

    } catch (error) {
      console.error(
        "Error claiming food:",
        error
      );

      alert(
        "❌ Error claiming food. Please try again."
      );
    }

    setClaimingId(null);
  };

  // ====================================================
  // FILTER LISTINGS
  // ====================================================

  let filteredListings =
    listings.filter((food) => {
      const expired =
        isFoodExpired(food);

      // Available
      if (filter === "available") {
        return (
          food.status ===
            "available" &&
          !expired
        );
      }

      // Claimed
      if (filter === "claimed") {
        return (
          food.status === "claimed"
        );
      }

      // All
      return true;
    });

  // ====================================================
  // SORT BY DISTANCE
  // ====================================================

  if (
    sortByDistance &&
    userLocation
  ) {
    filteredListings =
      [...filteredListings].sort(
        (a, b) => {
          const distA =
            a.coordinates
              ? getDistance(
                  userLocation.lat,
                  userLocation.lng,
                  a.coordinates[0],
                  a.coordinates[1]
                )
              : 9999;

          const distB =
            b.coordinates
              ? getDistance(
                  userLocation.lat,
                  userLocation.lng,
                  b.coordinates[0],
                  b.coordinates[1]
                )
              : 9999;

          return (
            Number(distA) -
            Number(distB)
          );
        }
      );
  }

  // ====================================================
  // STATISTICS
  // ====================================================

  const availableCount =
    listings.filter(
      (food) =>
        food.status ===
          "available" &&
        !isFoodExpired(food)
    ).length;

  const claimedCount =
    listings.filter(
      (food) =>
        food.status === "claimed"
    ).length;

  const expiredCount =
    listings.filter((food) =>
      isFoodExpired(food)
    ).length;

  const totalMeals =
    listings.reduce(
      (acc, food) => {
        const quantity =
          parseInt(food.quantity) || 0;

        return acc + quantity;
      },
      0
    );

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <div>

      {/* =================================================
          TOKEN POPUP
      ================================================= */}

      {showTokenPopup && (
        <div className="token-overlay">

          <div className="token-popup">

            <div className="token-popup-icon">
              🎉
            </div>

            <h2>
              Food Claimed Successfully!
            </h2>

            <p>
              Show this token to the
              restaurant for verification.
            </p>

            <div className="token-display">

              <span className="token-value">
                {claimedToken}
              </span>

            </div>

            <div className="token-instructions">

              <div className="token-step">
                <span>1️⃣</span>
                <p>
                  Screenshot or note
                  this token
                </p>
              </div>

              <div className="token-step">
                <span>2️⃣</span>
                <p>
                  Go to restaurant
                  and show token
                </p>
              </div>

              <div className="token-step">
                <span>3️⃣</span>
                <p>
                  Restaurant verifies
                  and hands over food
                </p>
              </div>

            </div>

            <button
              className="token-copy-btn"
              onClick={() => {
                navigator.clipboard
                  .writeText(
                    claimedToken
                  );

                alert(
                  "✅ Token copied to clipboard!"
                );
              }}
            >
              📋 Copy Token
            </button>

            <button
              className="token-close-btn"
              onClick={() =>
                setShowTokenPopup(false)
              }
            >
              ✅ Got it! Close
            </button>

          </div>

        </div>
      )}

      {/* =================================================
          NAVBAR
      ================================================= */}

      <nav className="ngo-navbar">

        <div className="ngo-navbar-logo">
          🌱 FoodBridge
        </div>

        <div className="ngo-navbar-links">

          <button
            onClick={() =>
              navigate("/")
            }
          >
            Home
          </button>

          <button
            onClick={() =>
              navigate("/login")
            }
          >
            Login
          </button>

          <button
            onClick={() =>
              navigate("/restaurant")
            }
          >
            Restaurant Portal
          </button>

        </div>

      </nav>

      {/* =================================================
          HERO
      ================================================= */}

      <div className="ngo-hero">

        <h1>
          🤝 NGO{" "}
          <span>Dashboard</span>
        </h1>

        <p>
          Discover and claim surplus
          food available near you
          in Nagpur
        </p>

      </div>

      {/* =================================================
          LOCATION BANNER
      ================================================= */}

      <div className="location-banner">

        {locationLoading && (
          <div className="loc-loading">
            ⏳ Getting your location...
          </div>
        )}

        {locationError && (
          <div className="loc-error">

            <span>
              {locationError}
            </span>

            <button
              onClick={getUserLocation}
            >
              🔄 Try Again
            </button>

          </div>
        )}

        {userLocation && (
          <div className="loc-success">

            <span>
              ✅ Location found!
              Showing distances
              from your position.
            </span>

            <span>
              📍{" "}
              {userLocation.lat.toFixed(
                4
              )}
              ,{" "}
              {userLocation.lng.toFixed(
                4
              )}
            </span>

          </div>
        )}

      </div>

      {/* =================================================
          STATS
      ================================================= */}

      <div className="ngo-stats">

        {[
          {
            icon: "✅",
            number: availableCount,
            label: "Available Now",
            color: "#16a34a",
          },

          {
            icon: "🍱",
            number: `${totalMeals}+`,
            label: "Total Meals",
            color: "#2563eb",
          },

          {
            icon: "🤝",
            number: claimedCount,
            label: "Claimed So Far",
            color: "#7c3aed",
          },

          {
            icon: "⏰",
            number: expiredCount,
            label: "Expired",
            color: "#dc2626",
          },
        ].map((stat) => (

          <div
            className="ngo-stat-card"
            key={stat.label}
          >

            <div className="ngo-stat-icon">
              {stat.icon}
            </div>

            <div
              className="ngo-stat-number"
              style={{
                color: stat.color,
              }}
            >
              {stat.number}
            </div>

            <div className="ngo-stat-label">
              {stat.label}
            </div>

          </div>

        ))}

      </div>

      {/* =================================================
          MAP
      ================================================= */}

      <div className="ngo-map-section">

        <div className="ngo-map-card">

          <div className="ngo-map-header">

            <h3>
              🗺️ Live Food Pickup
              Map — Nagpur
            </h3>

            <div className="ngo-map-legend">

              <span>
                🟢 Available
              </span>

              <span>
                ⚫ Claimed
              </span>

              <span>
                ⏰ Expired
              </span>

              <span>
                🔵 You
              </span>

            </div>

          </div>

          <MapContainer
            center={
              userLocation
                ? [
                    userLocation.lat,
                    userLocation.lng,
                  ]
                : NAGPUR_CENTER
            }
            zoom={13}
            style={{
              height: "420px",
              width: "100%",
            }}
          >

            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* FOOD MARKERS */}

            {listings.map((food) => {

              const expired =
                isFoodExpired(food);

              let markerIcon;

              if (
                food.status ===
                  "available" &&
                !expired
              ) {
                markerIcon =
                  greenIcon;
              } else {
                markerIcon =
                  greyIcon;
              }

              return (
                <Marker
                  key={food.id}
                  position={
                    Array.isArray(
                      food.coordinates
                    )
                      ? food.coordinates
                      : NAGPUR_CENTER
                  }
                  icon={markerIcon}
                >

                  <Popup>

                    <div
                      style={{
                        minWidth:
                          "210px",
                        fontFamily:
                          "Poppins, sans-serif",
                      }}
                    >

                      <h4
                        style={{
                          color:
                            food.status ===
                              "available" &&
                            !expired
                              ? "#16a34a"
                              : "#9ca3af",

                          fontWeight: 800,
                          fontSize:
                            "16px",

                          marginBottom:
                            "8px",
                        }}
                      >
                        {food.status ===
                          "available" &&
                        !expired
                          ? "🟢"
                          : expired
                          ? "⏰"
                          : "⚫"}{" "}
                        {food.foodItem}
                      </h4>

                      <p>
                        🏠{" "}
                        {food.restaurantName}
                      </p>

                      <p>
                        📦{" "}
                        {food.quantity}
                      </p>

                      <p>
                        📍{" "}
                        {food.location}
                      </p>

                      <p>
                        🚗 Pickup:{" "}
                        {food.pickupTime}
                      </p>

                      <p>
                        ⏰ Available until:
                        <br />
                        {formatExpiryDate(
                          food.expiresAt
                        )}
                      </p>

                      {food.tokenId && (
                        <p
                          style={{
                            margin:
                              "8px 0",
                            fontSize:
                              "13px",
                            fontWeight:
                              700,
                            color:
                              "#7c3aed",
                          }}
                        >
                          🎫 Token:{" "}
                          {food.tokenId}
                        </p>
                      )}

                      {userLocation &&
                        food.coordinates && (
                          <p
                            style={{
                              margin:
                                "8px 0",
                              fontSize:
                                "13px",
                              fontWeight:
                                700,
                              color:
                                "#2563eb",
                            }}
                          >
                            📏{" "}
                            {getDistance(
                              userLocation.lat,
                              userLocation.lng,
                              food.coordinates[0],
                              food.coordinates[1]
                            )}{" "}
                            km from you
                          </p>
                        )}

                      {/* STATUS */}

                      <div
                        style={{
                          marginTop:
                            "8px",
                        }}
                      >

                        <span
                          style={{
                            background:
                              food.status ===
                                "available" &&
                              !expired
                                ? "#dcfce7"
                                : expired
                                ? "#fee2e2"
                                : "#f3f4f6",

                            color:
                              food.status ===
                                "available" &&
                              !expired
                                ? "#16a34a"
                                : expired
                                ? "#dc2626"
                                : "#9ca3af",

                            padding:
                              "4px 12px",

                            borderRadius:
                              "20px",

                            fontSize:
                              "12px",

                            fontWeight:
                              700,
                          }}
                        >

                          {food.status ===
                            "available" &&
                          !expired
                            ? "✅ Available"
                            : expired
                            ? "⏰ Expired"
                            : "⚫ Claimed"}

                        </span>

                      </div>

                      {/* CLAIM */}

                      {food.status ===
                        "available" &&
                        !expired && (

                          <button
                            onClick={() =>
                              handleClaim(
                                food.id
                              )
                            }
                            disabled={
                              claimingId ===
                              food.id
                            }
                            style={{
                              marginTop:
                                "10px",

                              width:
                                "100%",

                              background:
                                "linear-gradient(135deg, #16a34a, #22c55e)",

                              color:
                                "white",

                              border:
                                "none",

                              padding:
                                "10px",

                              borderRadius:
                                "8px",

                              fontWeight:
                                700,

                              cursor:
                                "pointer",

                              fontFamily:
                                "Poppins, sans-serif",

                              fontSize:
                                "14px",
                            }}
                          >

                            {claimingId ===
                            food.id
                              ? "⏳ Claiming..."
                              : "🤝 Claim This Food"}

                          </button>

                        )}

                    </div>

                  </Popup>

                </Marker>
              );
            })}

            {/* USER LOCATION */}

            {userLocation && (
              <Marker
                position={[
                  userLocation.lat,
                  userLocation.lng,
                ]}
                icon={blueIcon}
              >

                <Popup>

                  <div
                    style={{
                      fontFamily:
                        "Poppins, sans-serif",

                      fontWeight: 700,

                      color:
                        "#1d4ed8",
                    }}
                  >
                    📍 You are here!
                  </div>

                </Popup>

              </Marker>
            )}

          </MapContainer>

        </div>

      </div>

      {/* =================================================
          FILTER + SORT
      ================================================= */}

      <div className="ngo-filter-section">

        {[
          {
            key: "all",
            label: "📋 All",
          },

          {
            key: "available",
            label: "✅ Available",
          },

          {
            key: "claimed",
            label: "⚫ Claimed",
          },
        ].map((f) => (

          <button
            key={f.key}
            className={`filter-btn ${
              filter === f.key
                ? "active"
                : ""
            }`}
            onClick={() =>
              setFilter(f.key)
            }
          >
            {f.label}
          </button>

        ))}

        {userLocation && (

          <button
            className={`filter-btn ${
              sortByDistance
                ? "active"
                : ""
            }`}
            onClick={() =>
              setSortByDistance(
                !sortByDistance
              )
            }
          >
            📏{" "}
            {sortByDistance
              ? "Sorted by Distance ✅"
              : "Sort by Distance"}
          </button>

        )}

        <button
          className="refresh-btn"
          onClick={fetchListings}
        >
          🔄 Refresh
        </button>

      </div>

      {/* =================================================
          FOOD CARDS
      ================================================= */}

      <div className="ngo-cards-section">

        {loading ? (

          <div className="loading-state">
            ⏳ Loading food listings...
          </div>

        ) : (

          <div className="ngo-cards-grid">

            {filteredListings.length ===
            0 ? (

              <div className="empty-cards">
                😕 No{" "}
                {filter !== "all"
                  ? filter
                  : ""}{" "}
                listings found.
              </div>

            ) : (

              filteredListings.map(
                (food) => {

                  const expired =
                    isFoodExpired(
                      food
                    );

                  const available =
                    food.status ===
                      "available" &&
                    !expired;

                  const distance =
                    userLocation &&
                    food.coordinates
                      ? getDistance(
                          userLocation.lat,
                          userLocation.lng,
                          food.coordinates[0],
                          food.coordinates[1]
                        )
                      : null;

                  return (

                    <div
                      key={food.id}
                      className={`ngo-food-card ${
                        food.status ===
                        "claimed"
                          ? "claimed"
                          : ""
                      }`}
                    >

                      {/* CARD HEADER */}

                      <div className="ngo-card-header">

                        <div className="ngo-card-title">
                          🍽️{" "}
                          {food.foodItem}
                        </div>

                        <span
                          style={{
                            background:
                              available
                                ? "#dcfce7"
                                : expired
                                ? "#fee2e2"
                                : "#f3f4f6",

                            color:
                              available
                                ? "#16a34a"
                                : expired
                                ? "#dc2626"
                                : "#9ca3af",

                            padding:
                              "4px 12px",

                            borderRadius:
                              "50px",

                            fontSize:
                              "11px",

                            fontWeight:
                              700,
                          }}
                        >

                          {available
                            ? "✅ Available"
                            : expired
                            ? "⏰ Expired"
                            : "⚫ Claimed"}

                        </span>

                      </div>

                      {/* INFO */}

                      <p className="ngo-card-info">
                        🏠{" "}
                        {food.restaurantName}
                      </p>

                      <p className="ngo-card-info">
                        📦{" "}
                        {food.quantity}
                      </p>

                      <p className="ngo-card-info">
                        📍{" "}
                        {food.location}
                      </p>

                      <p className="ngo-card-info">
                        🚗 Pickup:{" "}
                        {food.pickupTime}
                      </p>

                      <p className="ngo-card-info">
                        ⏰ Available until:{" "}
                        {formatExpiryDate(
                          food.expiresAt
                        )}
                      </p>

                      {/* DISTANCE */}

                      {distance && (

                        <div
                          className={`distance-badge ${
                            Number(distance) <=
                            1
                              ? "dist-close"
                              : Number(
                                  distance
                                ) <= 3
                              ? "dist-near"
                              : "dist-far"
                          }`}
                        >

                          {Number(distance) <=
                          1
                            ? `🟢 ${distance} km — Very Close!`
                            : Number(
                                distance
                              ) <= 3
                            ? `🟡 ${distance} km — Nearby`
                            : `🔴 ${distance} km away`}

                        </div>

                      )}

                      {/* EXPIRED MESSAGE */}

                      {expired &&
                        food.status ===
                          "available" && (

                          <div
                            style={{
                              marginTop:
                                "10px",

                              padding:
                                "10px",

                              background:
                                "#fee2e2",

                              color:
                                "#dc2626",

                              borderRadius:
                                "8px",

                              fontWeight:
                                700,

                              fontSize:
                                "13px",
                            }}
                          >
                            ⏰ This food is
                            no longer
                            available.
                          </div>

                        )}

                      {/* TOKEN */}

                      {food.status ===
                        "claimed" &&
                        food.tokenId && (

                          <div className="token-box">

                            <p className="token-label">
                              🎫 Verification
                              Token
                            </p>

                            <p className="token-id">
                              {food.tokenId}
                            </p>

                            <p className="token-hint">
                              Show this to
                              restaurant
                            </p>

                          </div>

                        )}

                      {/* CLAIM BUTTON */}

                      {available ? (

                        <button
                          className="ngo-claim-btn"
                          onClick={() =>
                            handleClaim(
                              food.id
                            )
                          }
                          disabled={
                            claimingId ===
                            food.id
                          }
                        >

                          {claimingId ===
                          food.id
                            ? "⏳ Claiming..."
                            : "🤝 Claim This Food"}

                        </button>

                      ) : expired ? (

                        <div
                          className="ngo-claimed-tag"
                          style={{
                            background:
                              "#fee2e2",

                            color:
                              "#dc2626",
                          }}
                        >
                          ⏰ Food Expired
                        </div>

                      ) : (

                        <div className="ngo-claimed-tag">
                          ⚫ Already Claimed
                        </div>

                      )}

                    </div>

                  );
                }
              )

            )}

          </div>

        )}

      </div>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer className="ngo-footer">

        <p>
          🌱 FoodBridge
        </p>

        <p>
          From leftovers to lives —
          Made with ❤️ in Nagpur
        </p>

      </footer>

    </div>
  );
}