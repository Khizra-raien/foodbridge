import { useState, useEffect } from "react";
import { db, auth } from "../firebase";

import {
  collection,
  addDoc,
  getDocs,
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

import "./RestaurantDashboard.css";

// ======================================================
// LEAFLET ICON FIX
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
// NAGPUR CENTER
// ======================================================

const NAGPUR_CENTER = [21.1458, 79.0882];

// ======================================================
// MAP ICON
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

const availableIcon = createColoredIcon("#16a34a");

// ======================================================
// GET COORDINATES
// ======================================================

async function getCoordinates(address) {
  try {
    const query = encodeURIComponent(address + ", India");

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`,
      {
        headers: {
          "Accept-Language": "en",
        },
      }
    );

    const data = await response.json();

    if (data && data.length > 0) {
      return [
        parseFloat(data[0].lat),
        parseFloat(data[0].lon),
      ];
    }

    return null;
  } catch (error) {
    console.error("Geocoding error:", error);
    return null;
  }
}

// ======================================================
// EXPIRY HELPER
// ======================================================

function getExpiryDate(value) {
  if (!value) {
    return null;
  }

  try {
    // Firebase Timestamp
    if (typeof value.toDate === "function") {
      return value.toDate();
    }

    // JavaScript Date
    if (value instanceof Date) {
      return value;
    }

    // String
    const date = new Date(value);

    if (isNaN(date.getTime())) {
      return null;
    }

    return date;
  } catch (error) {
    console.error("Expiry conversion error:", error);
    return null;
  }
}

// ======================================================
// CHECK EXPIRY
// ======================================================

function isFoodExpired(food) {
  if (!food.expiresAt) {
    return false;
  }

  const expiryDate = getExpiryDate(food.expiresAt);

  if (!expiryDate) {
    return false;
  }

  return expiryDate.getTime() <= Date.now();
}

// ======================================================
// FORMAT EXPIRY
// ======================================================

function formatExpiryDate(expiresAt) {
  if (!expiresAt) {
    return "Not set";
  }

  const date = getExpiryDate(expiresAt);

  if (!date) {
    return "Invalid date";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// ======================================================
// MAIN COMPONENT
// ======================================================

export default function RestaurantDashboard() {
  const navigate = useNavigate();

  // ====================================================
  // FORM
  // ====================================================

  const [form, setForm] = useState({
    restaurantName: "",
    phoneNumber: "",
    foodItem: "",
    quantity: "",
    pickupHour: "",
    pickupMinute: "",
    pickupAmPm: "",
    location: "",
    expiresAt: "",
  });

  // ====================================================
  // STATES
  // ====================================================

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState("");

  // ====================================================
  // FETCH LISTINGS
  // ====================================================

  const fetchListings = async () => {
    try {
      console.log("🔥 Fetching food listings...");

      const snapshot = await getDocs(
        collection(db, "foodListings")
      );

      const data = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      console.log("🔥 Firebase listings:", data);

      setListings(data);
    } catch (error) {
      console.error(
        "❌ Error fetching listings:",
        error
      );
    }
  };

  // ====================================================
  // INITIAL LOAD
  // ====================================================

  useEffect(() => {
    fetchListings();
  }, []);

  // ====================================================
  // HANDLE INPUT
  // ====================================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ====================================================
  // SUBMIT
  // ====================================================

  const handleSubmit = async () => {
    console.log("=================================");
    console.log("🔥 POST FOOD STARTED");
    console.log("FORM DATA:", form);
    console.log("AUTH USER:", auth.currentUser);
    console.log("=================================");

    // --------------------------------------------------
    // REQUIRED FIELDS
    // --------------------------------------------------

    if (!form.restaurantName.trim()) {
      alert("⚠️ Enter restaurant name");
      return;
    }

    if (!form.phoneNumber.trim()) {
      alert("⚠️ Enter phone number");
      return;
    }

    if (!form.foodItem.trim()) {
      alert("⚠️ Enter food item");
      return;
    }

    if (!form.quantity.trim()) {
      alert("⚠️ Enter quantity");
      return;
    }

    if (!form.pickupHour) {
      alert("⚠️ Select pickup hour");
      return;
    }

    if (!form.pickupMinute) {
      alert("⚠️ Select pickup minute");
      return;
    }

    if (!form.pickupAmPm) {
      alert("⚠️ Select AM/PM");
      return;
    }

    if (!form.location.trim()) {
      alert("⚠️ Enter restaurant location");
      return;
    }

    // --------------------------------------------------
    // PHONE
    // --------------------------------------------------

    if (!/^[0-9]{10}$/.test(form.phoneNumber.trim())) {
      alert("⚠️ Enter a valid 10-digit phone number");
      return;
    }

    console.log("✅ Basic validation passed");

    // --------------------------------------------------
    // PICKUP TIME
    // --------------------------------------------------

    const pickupTime =
      `${form.pickupHour}:${form.pickupMinute} ${form.pickupAmPm}`;

    console.log("🚗 Pickup time:", pickupTime);

    // --------------------------------------------------
    // EXPIRY
    // --------------------------------------------------

    let expiryTimestamp = null;

    if (form.expiresAt) {
      console.log(
        "⏰ Raw expiry value:",
        form.expiresAt
      );

      const expiryDate = new Date(form.expiresAt);

      console.log(
        "⏰ Converted expiry:",
        expiryDate
      );

      if (!isNaN(expiryDate.getTime())) {
        expiryTimestamp =
          Timestamp.fromDate(expiryDate);

        console.log(
          "✅ Expiry converted to Firebase Timestamp"
        );
      } else {
        console.log(
          "⚠️ Invalid expiry entered. Saving without expiry."
        );
      }
    } else {
      console.log(
        "ℹ️ No expiry selected. Saving without expiry."
      );
    }

    // --------------------------------------------------
    // START LOADING
    // --------------------------------------------------

    setLoading(true);

    setSuccess("📍 Getting location...");

    try {
      // ------------------------------------------------
      // GET LOCATION
      // ------------------------------------------------

      console.log("📍 Searching location...");

      const coordinates =
        await getCoordinates(form.location);

      console.log(
        "📍 Coordinates:",
        coordinates
      );

      // ------------------------------------------------
      // CREATE FIREBASE OBJECT
      // ------------------------------------------------

      const foodData = {
        restaurantName:
          form.restaurantName.trim(),

        phoneNumber:
          form.phoneNumber.trim(),

        foodItem:
          form.foodItem.trim(),

        quantity:
          form.quantity.trim(),

        pickupTime:
          pickupTime,

        location:
          form.location.trim(),

        status:
          "available",

        coordinates:
          coordinates || NAGPUR_CENTER,

        postedAt:
          Timestamp.now(),

        restaurantId:
          auth.currentUser
            ? auth.currentUser.uid
            : null,
      };

      // Only add expiresAt if valid
      if (expiryTimestamp) {
        foodData.expiresAt =
          expiryTimestamp;
      }

      console.log(
        "🔥 FINAL DATA GOING TO FIREBASE:",
        foodData
      );

      setSuccess(
        "🔥 Saving food listing..."
      );

      // ------------------------------------------------
      // ADD FIREBASE DOCUMENT
      // ------------------------------------------------

      const documentReference =
        await addDoc(
          collection(db, "foodListings"),
          foodData
        );

      console.log(
        "================================="
      );

      console.log(
        "🎉 FIREBASE SUCCESS!"
      );

      console.log(
        "Document ID:",
        documentReference.id
      );

      console.log(
        "================================="
      );

      // ------------------------------------------------
      // SUCCESS
      // ------------------------------------------------

      setSubmitted(true);

      setSuccess(
        "✅ Food listing added successfully!"
      );

      alert(
        "✅ Food posted successfully!"
      );

      // ------------------------------------------------
      // RESET
      // ------------------------------------------------

      setForm({
        restaurantName: "",
        phoneNumber: "",
        foodItem: "",
        quantity: "",
        pickupHour: "",
        pickupMinute: "",
        pickupAmPm: "",
        location: "",
        expiresAt: "",
      });

      // ------------------------------------------------
      // REFRESH
      // ------------------------------------------------

      await fetchListings();

      setTimeout(() => {
        setSubmitted(false);
        setSuccess("");
      }, 3000);

    } catch (error) {
      console.error(
        "================================="
      );

      console.error(
        "❌ FIREBASE ERROR:",
        error
      );

      console.error(
        "❌ ERROR CODE:",
        error.code
      );

      console.error(
        "❌ ERROR MESSAGE:",
        error.message
      );

      console.error(
        "================================="
      );

      alert(
        "❌ Food could not be added.\n\n" +
        error.message
      );

      setSuccess("");
    } finally {
      setLoading(false);
    }
  };

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <div>

      {/* =================================================
          NAVBAR
      ================================================= */}

      <nav className="rest-navbar">

        <div className="rest-navbar-logo">
          🌱 FoodBridge
        </div>

        <div className="rest-navbar-links">

          <button
            onClick={() => navigate("/")}
          >
            Home
          </button>

          <button
            onClick={() => navigate("/login")}
          >
            Login
          </button>

          <button
            onClick={() => navigate("/ngo")}
          >
            NGO Portal
          </button>

        </div>

      </nav>

      {/* =================================================
          HERO
      ================================================= */}

      <div className="rest-hero">

        <h1>
          🍽️ Restaurant{" "}
          <span>Dashboard</span>
        </h1>

        <p>
          Post your surplus food and help
          feed those in need across Nagpur
        </p>

      </div>

      {/* =================================================
          FORM + MAP
      ================================================= */}

      <div className="rest-content">

        {/* =================================================
            FORM
        ================================================= */}

        <div className="form-card">

          <h2>
            📤 Post Surplus Food
          </h2>

          {/* SUCCESS */}

          {submitted && (
            <div className="success-banner">
              ✅ Food posted successfully!
              NGOs can now see it.
            </div>
          )}

          {success && (
            <div className="geocoding-status">
              {success}
            </div>
          )}

          {/* RESTAURANT */}

          <div className="form-group">

            <label>
              🏠 Restaurant Name
            </label>

            <input
              type="text"
              name="restaurantName"
              value={form.restaurantName}
              onChange={handleChange}
              placeholder="e.g. Hotel Ashoka"
            />

          </div>

          {/* PHONE */}

          <div className="form-group phone-group">

            <label>
              📞 Contact Phone Number
            </label>

            <div className="phone-input-wrapper">

              <span className="phone-prefix">
                +91
              </span>

              <input
                type="tel"
                name="phoneNumber"
                value={form.phoneNumber}
                onChange={handleChange}
                placeholder="9876543210"
                maxLength={10}
                className="phone-input"
              />

            </div>

          </div>

          {/* FOOD */}

          <div className="form-group">

            <label>
              🍱 Food Item
            </label>

            <input
              type="text"
              name="foodItem"
              value={form.foodItem}
              onChange={handleChange}
              placeholder="Rice & Dal"
            />

          </div>

          {/* QUANTITY */}

          <div className="form-group">

            <label>
              📦 Quantity
            </label>

            <input
              type="text"
              name="quantity"
              value={form.quantity}
              onChange={handleChange}
              placeholder="20 plates"
            />

          </div>

          {/* PICKUP */}

          <div className="form-group">

            <label>
              🚗 Pickup Time
            </label>

            <div className="time-row">

              <select
                name="pickupHour"
                value={form.pickupHour}
                onChange={handleChange}
              >

                <option value="">
                  Hour
                </option>

                {Array.from(
                  { length: 12 },
                  (_, index) => {
                    const hour =
                      String(index + 1)
                        .padStart(2, "0");

                    return (
                      <option
                        key={hour}
                        value={hour}
                      >
                        {hour}
                      </option>
                    );
                  }
                )}

              </select>

              <select
                name="pickupMinute"
                value={form.pickupMinute}
                onChange={handleChange}
              >

                <option value="">
                  Min
                </option>

                <option value="00">
                  00
                </option>

                <option value="15">
                  15
                </option>

                <option value="30">
                  30
                </option>

                <option value="45">
                  45
                </option>

              </select>

              <select
                name="pickupAmPm"
                value={form.pickupAmPm}
                onChange={handleChange}
              >

                <option value="">
                  AM/PM
                </option>

                <option value="AM">
                  AM
                </option>

                <option value="PM">
                  PM
                </option>

              </select>

            </div>

          </div>

          {/* =================================================
              EXPIRY
          ================================================= */}

          <div className="form-group">

            <label>
              ⏰ Food Available Until
            </label>

            <input
              type="datetime-local"
              name="expiresAt"
              value={form.expiresAt}
              onChange={handleChange}
            />

            <small className="location-hint">
              Optional. If selected, choose a
              future date and time.
            </small>

          </div>

          {/* LOCATION */}

          <div className="form-group">

            <label>
              📍 Restaurant Location
            </label>

            <input
              type="text"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="Jafar Nagar, Nagpur"
            />

          </div>

          {/* LOCATION PREVIEW */}

          {form.location.length > 5 && (
            <div className="location-preview">

              <p className="location-preview-text">

                🔍 Will search:{" "}

                <strong>
                  {form.location}, India
                </strong>

              </p>

            </div>
          )}

          {/* =================================================
              SUBMIT BUTTON
          ================================================= */}

          <button
            type="button"
            className="submit-btn"
            disabled={loading}
            onClick={handleSubmit}
          >

            {loading
              ? "⏳ Posting..."
              : "📤 Post Food Listing"}

          </button>

        </div>

        {/* =================================================
            MAP
        ================================================= */}

        <div className="map-card">

          <div className="map-header">

            <h3>
              🗺️ Live Food Map
            </h3>

            <span className="map-badge">
              🔴 LIVE
            </span>

          </div>

          <MapContainer
            center={NAGPUR_CENTER}
            zoom={13}
            style={{
              height: "480px",
              width: "100%",
            }}
          >

            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {listings
              .filter(
                (food) =>
                  food.status === "available" &&
                  !isFoodExpired(food)
              )
              .map((food) => (

                <Marker
                  key={food.id}
                  position={
                    Array.isArray(
                      food.coordinates
                    )
                      ? food.coordinates
                      : NAGPUR_CENTER
                  }
                  icon={availableIcon}
                >

                  <Popup>

                    <div
                      style={{
                        minWidth: "180px",
                      }}
                    >

                      <h4>
                        🍽️ {food.foodItem}
                      </h4>

                      <p>
                        🏠 {food.restaurantName}
                      </p>

                      <p>
                        📞 {food.phoneNumber}
                      </p>

                      <p>
                        📦 {food.quantity}
                      </p>

                      <p>
                        📍 {food.location}
                      </p>

                      <p>
                        🚗 {food.pickupTime}
                      </p>

                      <p>
                        ⏰ Available until:
                        <br />
                        {formatExpiryDate(
                          food.expiresAt
                        )}
                      </p>

                    </div>

                  </Popup>

                </Marker>

              ))}

          </MapContainer>

        </div>

      </div>

      {/* =================================================
          LISTINGS
      ================================================= */}

      <div className="listings-section">

        <div className="listings-card">

          <h3>
            📋 Your Recent Listings
          </h3>

          {listings.length === 0 ? (

            <div className="empty-state">
              😕 No listings yet.
            </div>

          ) : (

            <table className="listings-table">

              <thead>

                <tr>

                  <th>
                    Food Item
                  </th>

                  <th>
                    Restaurant
                  </th>

                  <th>
                    Phone
                  </th>

                  <th>
                    Quantity
                  </th>

                  <th>
                    Location
                  </th>

                  <th>
                    Pickup
                  </th>

                  <th>
                    Available Until
                  </th>

                  <th>
                    Status
                  </th>

                </tr>

              </thead>

              <tbody>

                {listings.map((food) => {

                  const expired =
                    isFoodExpired(food);

                  return (

                    <tr key={food.id}>

                      <td>
                        <strong>
                          {food.foodItem}
                        </strong>
                      </td>

                      <td>
                        {food.restaurantName}
                      </td>

                      <td>
                        +91 {food.phoneNumber}
                      </td>

                      <td>
                        {food.quantity}
                      </td>

                      <td>
                        {food.location}
                      </td>

                      <td>
                        {food.pickupTime}
                      </td>

                      <td>

                        {food.expiresAt
                          ? formatExpiryDate(
                              food.expiresAt
                            )
                          : "No expiry"}

                      </td>

                      <td>

                        {expired ? (

                          <span
                            style={{
                              color: "#dc2626",
                              fontWeight: 700,
                            }}
                          >
                            ⏰ Expired
                          </span>

                        ) : food.status ===
                          "available" ? (

                          <span
                            style={{
                              color: "#16a34a",
                              fontWeight: 700,
                            }}
                          >
                            ✅ Available
                          </span>

                        ) : (

                          <span>
                            ❌ Claimed
                          </span>

                        )}

                      </td>

                    </tr>

                  );

                })}

              </tbody>

            </table>

          )}

        </div>

      </div>

      {/* FOOTER */}

      <footer className="rest-footer">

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