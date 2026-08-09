import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { doc, setDoc, getDoc, Timestamp } from "firebase/firestore";
import { auth, db, googleProvider } from "../firebase";
import "./Login.css";

// ===== CLOUDINARY CONFIG =====
const CLOUDINARY_CLOUD_NAME = "dzqhpr2yw";
const CLOUDINARY_UPLOAD_PRESET = "foodbridge_uploads";

// ===== VALID NGO EMAIL DOMAINS =====
const NGO_DOMAINS = [
  ".org",
  ".ngo",
  ".ong",
  ".foundation",
  "ngo.in",
  "org.in",
  "foundation.in",
  "gmail.com",
];

function isValidNGOEmail(email) {
  const lowerEmail = email.toLowerCase();

  return NGO_DOMAINS.some((domain) => {
    if (domain.startsWith(".")) {
      return lowerEmail.endsWith(domain);
    }

    return lowerEmail.endsWith("@" + domain);
  });
}

// ===== CLOUDINARY UPLOAD FUNCTION =====
async function uploadToCloudinary(file) {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok || !data.secure_url) {
    throw new Error(
      data.error?.message || "Upload failed. Check Cloudinary configuration."
    );
  }

  return data.secure_url;
}

// ===== MAIN COMPONENT =====
export default function Login() {
  const navigate = useNavigate();

  // Selected role
  const [userType, setUserType] = useState("restaurant");

  const [authMode, setAuthMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ===== LOGIN STATE =====
  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  // ===== RESTAURANT SIGNUP STATE =====
  const [restData, setRestData] = useState({
    ownerName: "",
    restaurantName: "",
    email: "",
    phone: "",
    address: "",
    licenseNumber: "",
    password: "",
    confirmPassword: "",
  });

  // ===== LICENSE FILE =====
  const [licenseFile, setLicenseFile] = useState(null);
  const [licensePreview, setLicensePreview] = useState(null);

  // ===== NGO SIGNUP STATE =====
  const [ngoData, setNgoData] = useState({
    ngoName: "",
    email: "",
    phone: "",
    address: "",
    registrationNumber: "",
    password: "",
    confirmPassword: "",
  });

  // ===== OTP STATE =====
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [enteredOtp, setEnteredOtp] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);

  // =========================================================
  // LICENSE UPLOAD
  // =========================================================

  const handleLicenseUpload = (e) => {
    const file = e.target.files[0];

    if (file) {
      setLicenseFile(file);
      setLicensePreview(URL.createObjectURL(file));
      setError("");
    }
  };

  // =========================================================
  // SEND OTP
  // =========================================================

  const sendOTP = (phone) => {
    if (!phone || phone.length < 10) {
      setError("⚠️ Enter a valid 10-digit phone number!");
      return;
    }

    const generatedOtp = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    setOtp(generatedOtp);
    setOtpSent(true);
    setEnteredOtp("");
    setPhoneVerified(false);
    setError("");

    // DEMO ONLY
    alert(`Demo OTP: ${generatedOtp}`);
  };

  // =========================================================
  // VERIFY OTP
  // =========================================================

  const verifyOTP = () => {
    if (!enteredOtp) {
      setError("⚠️ Please enter the OTP.");
      return;
    }

    if (enteredOtp === otp) {
      setPhoneVerified(true);
      setError("");
      setSuccess("✅ Phone number verified successfully!");
    } else {
      setError("❌ Wrong OTP! Please try again.");
    }
  };

  // =========================================================
  // GOOGLE LOGIN / SIGNUP
  // =========================================================

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await signInWithPopup(auth, googleProvider);

      const user = result.user;

      console.log("Google user:", user.email);

      const userRef = doc(db, "users", user.uid);

      const userDoc = await getDoc(userRef);

      // =====================================================
      // EXISTING USER
      // =====================================================

      if (userDoc.exists()) {
        const userData = userDoc.data();

        console.log("Existing user type:", userData.type);

        // Check account status
        if (userData.status === "pending") {
          setError(
            "⏳ Your account is pending admin approval. Please wait for verification."
          );

          setLoading(false);
          return;
        }

        // Check role
        if (userData.type === "restaurant") {
          navigate("/restaurant");
          return;
        }

        if (userData.type === "ngo") {
          navigate("/ngo");
          return;
        }

        // Unknown role
        setError(
          "❌ Your account has an invalid role. Please contact support."
        );

        setLoading(false);
        return;
      }

      // =====================================================
      // NEW GOOGLE USER
      // =====================================================

      await setDoc(userRef, {
        name: user.displayName || "",
        email: user.email || "",
        type: userType,
        status: "pending",
        createdAt: Timestamp.now(),
        loginMethod: "google",
      });

      setSuccess(
        `✅ ${userType === "restaurant" ? "Restaurant" : "NGO"} account created! Your account is awaiting admin verification.`
      );

      setLoading(false);
    } catch (err) {
      console.error("GOOGLE LOGIN ERROR:", err);
      console.error("ERROR CODE:", err.code);
      console.error("ERROR MESSAGE:", err.message);

      setError(
        `❌ ${err.code || "Login failed"}: ${
          err.message || "Unable to login."
        }`
      );

      setLoading(false);
    }
  };

  // =========================================================
  // EMAIL LOGIN
  // =========================================================

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    if (!loginData.email || !loginData.password) {
      setError("⚠️ Please fill all fields!");
      setLoading(false);
      return;
    }

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        loginData.email,
        loginData.password
      );

      const userDoc = await getDoc(
        doc(db, "users", result.user.uid)
      );

      if (!userDoc.exists()) {
        setError(
          "❌ User data not found. Please register again."
        );

        setLoading(false);
        return;
      }

      const userData = userDoc.data();

      console.log("Logged-in user role:", userData.type);

      // =====================================================
      // CHECK ACCOUNT STATUS
      // =====================================================

      if (userData.status === "pending") {
        setError(
          "⏳ Your account is pending admin approval. We'll notify you soon."
        );

        setLoading(false);
        return;
      }

      // =====================================================
      // IMPORTANT:
      // CHECK THE REAL ROLE FROM FIRESTORE
      // NOT THE CURRENT TOGGLE
      // =====================================================

      if (userData.type === "restaurant") {
        navigate("/restaurant");
      } else if (userData.type === "ngo") {
        navigate("/ngo");
      } else {
        setError(
          "❌ Invalid account type. Please contact support."
        );
      }
    } catch (err) {
      console.error("EMAIL LOGIN ERROR:", err);

      if (err.code === "auth/invalid-credential") {
        setError("❌ Invalid email or password!");
      } else if (err.code === "auth/user-not-found") {
        setError("❌ Account not found. Please register first.");
      } else if (err.code === "auth/wrong-password") {
        setError("❌ Incorrect password!");
      } else {
        setError(
          `❌ Login failed: ${err.message || "Please try again."}`
        );
      }
    }

    setLoading(false);
  };

  // =========================================================
  // RESTAURANT SIGNUP
  // =========================================================

  const handleRestaurantSignup = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    // Validation
    if (
      !restData.ownerName ||
      !restData.restaurantName ||
      !restData.email ||
      !restData.phone ||
      !restData.address ||
      !restData.licenseNumber ||
      !restData.password
    ) {
      setError("⚠️ Please fill all required fields!");
      setLoading(false);
      return;
    }

    if (!licenseFile) {
      setError("⚠️ Please upload your business license!");
      setLoading(false);
      return;
    }

    if (!phoneVerified) {
      setError("⚠️ Please verify your phone number first!");
      setLoading(false);
      return;
    }

    if (restData.password !== restData.confirmPassword) {
      setError("⚠️ Passwords do not match!");
      setLoading(false);
      return;
    }

    if (restData.password.length < 6) {
      setError("⚠️ Password must be at least 6 characters!");
      setLoading(false);
      return;
    }

    try {
      // Upload license
      setSuccess("⏳ Uploading license document...");

      const licenseURL = await uploadToCloudinary(licenseFile);

      // Create Firebase Auth user
      const result = await createUserWithEmailAndPassword(
        auth,
        restData.email,
        restData.password
      );

      // Save user information
      await setDoc(doc(db, "users", result.user.uid), {
        type: "restaurant",
        ownerName: restData.ownerName,
        restaurantName: restData.restaurantName,
        email: restData.email,
        phone: restData.phone,
        address: restData.address,
        licenseNumber: restData.licenseNumber,
        licenseURL: licenseURL,
        status: "pending",
        createdAt: Timestamp.now(),
        loginMethod: "email",
      });

      setSuccess(
        "✅ Registration successful! Your license has been uploaded. Account under review — we'll verify within 24 hours."
      );

      setAuthMode("login");

      // Reset login form
      setLoginData({
        email: restData.email,
        password: "",
      });
    } catch (err) {
      console.error("RESTAURANT SIGNUP ERROR:", err);

      if (err.code === "auth/email-already-in-use") {
        setError(
          "❌ Email already registered! Please login."
        );
      } else {
        setError(
          "❌ Registration failed: " +
            (err.message || "Please try again.")
        );
      }
    }

    setLoading(false);
  };

  // =========================================================
  // NGO SIGNUP
  // =========================================================

  const handleNGOSignup = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    // Validation
    if (
      !ngoData.ngoName ||
      !ngoData.email ||
      !ngoData.phone ||
      !ngoData.address ||
      !ngoData.registrationNumber ||
      !ngoData.password
    ) {
      setError("⚠️ Please fill all required fields!");
      setLoading(false);
      return;
    }

    if (!isValidNGOEmail(ngoData.email)) {
      setError(
        "❌ Please use a valid NGO email (e.g. contact@helpindia.org)"
      );
      setLoading(false);
      return;
    }

    if (!phoneVerified) {
      setError("⚠️ Please verify your phone number first!");
      setLoading(false);
      return;
    }

    if (ngoData.password !== ngoData.confirmPassword) {
      setError("⚠️ Passwords do not match!");
      setLoading(false);
      return;
    }

    if (ngoData.password.length < 6) {
      setError("⚠️ Password must be at least 6 characters!");
      setLoading(false);
      return;
    }

    try {
      const result = await createUserWithEmailAndPassword(
        auth,
        ngoData.email,
        ngoData.password
      );

      await setDoc(doc(db, "users", result.user.uid), {
        type: "ngo",
        ngoName: ngoData.ngoName,
        email: ngoData.email,
        phone: ngoData.phone,
        address: ngoData.address,
        registrationNumber: ngoData.registrationNumber,
        status: "pending",
        createdAt: Timestamp.now(),
        loginMethod: "email",
      });

      setSuccess(
        "✅ NGO Registration successful! Your account is under admin review — approval takes 24-48 hours."
      );

      setAuthMode("login");

      // Reset login form
      setLoginData({
        email: ngoData.email,
        password: "",
      });
    } catch (err) {
      console.error("NGO SIGNUP ERROR:", err);

      if (err.code === "auth/email-already-in-use") {
        setError(
          "❌ Email already registered! Please login."
        );
      } else {
        setError(
          "❌ Registration failed: " +
            (err.message || "Please try again.")
        );
      }
    }

    setLoading(false);
  };

  // =========================================================
  // CHANGE USER TYPE
  // =========================================================

  const handleTypeChange = (type) => {
    setUserType(type);

    setError("");
    setSuccess("");

    setPhoneVerified(false);
    setOtpSent(false);
    setOtp("");
    setEnteredOtp("");
  };

  // =========================================================
  // JSX
  // =========================================================

  return (
    <div className="login-page">

      {/* NAVBAR */}
      <nav className="login-navbar">
        <div
          className="login-navbar-logo"
          onClick={() => navigate("/")}
        >
          🌱 FoodBridge
        </div>

        <div className="login-navbar-tag">
          🔐 Secure Verification Portal
        </div>
      </nav>

      {/* HERO */}
      <div className="login-hero">
        <h1>
          Welcome to <span>FoodBridge</span>
        </h1>

        <p>
          Join our verified network of restaurants and NGOs
          fighting food waste
        </p>
      </div>

      <div className="login-container">

        {/* USER TYPE TOGGLE */}
        <div className="user-type-toggle">

          <button
            type="button"
            className={`type-btn ${
              userType === "restaurant"
                ? "active-rest"
                : ""
            }`}
            onClick={() =>
              handleTypeChange("restaurant")
            }
          >
            🍽️ Restaurant
          </button>

          <button
            type="button"
            className={`type-btn ${
              userType === "ngo"
                ? "active-ngo"
                : ""
            }`}
            onClick={() =>
              handleTypeChange("ngo")
            }
          >
            🤝 NGO
          </button>

        </div>

        {/* AUTH TABS */}
        <div className="auth-tabs">

          <button
            type="button"
            className={`auth-tab ${
              authMode === "login"
                ? "active"
                : ""
            }`}
            onClick={() => {
              setAuthMode("login");
              setError("");
              setSuccess("");
            }}
          >
            🔑 Login
          </button>

          <button
            type="button"
            className={`auth-tab ${
              authMode === "signup"
                ? "active"
                : ""
            }`}
            onClick={() => {
              setAuthMode("signup");
              setError("");
              setSuccess("");
            }}
          >
            📝 Sign Up
          </button>

        </div>

        {/* CARD */}
        <div
          className={`login-card ${
            userType === "ngo"
              ? "ngo-card"
              : "rest-card"
          }`}
        >

          {/* ALERTS */}
          {error && (
            <div className="alert-error">
              {error}
            </div>
          )}

          {success && (
            <div className="alert-success">
              {success}
            </div>
          )}

          {/* ================================================= */}
          {/* LOGIN */}
          {/* ================================================= */}

          {authMode === "login" && (
            <div className="form-section">

              <h2 className="form-title">
                {userType === "restaurant"
                  ? "🍽️ Restaurant Login"
                  : "🤝 NGO Login"}
              </h2>

              {/* GOOGLE LOGIN */}
              <button
                type="button"
                className="google-btn"
                onClick={handleGoogleLogin}
                disabled={loading}
              >
                <img
                  src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                  alt="Google"
                  width="20"
                />

                {loading
                  ? "⏳ Please wait..."
                  : "Continue with Google"}
              </button>

              <div className="divider">
                <span>or</span>
              </div>

              {/* EMAIL */}
              <div className="form-group">

                <label>
                  📧 Email Address
                </label>

                <input
                  type="email"
                  placeholder="your@email.com"
                  value={loginData.email}
                  onChange={(e) =>
                    setLoginData({
                      ...loginData,
                      email: e.target.value,
                    })
                  }
                />

              </div>

              {/* PASSWORD */}
              <div className="form-group">

                <label>
                  🔒 Password
                </label>

                <input
                  type="password"
                  placeholder="Enter your password"
                  value={loginData.password}
                  onChange={(e) =>
                    setLoginData({
                      ...loginData,
                      password: e.target.value,
                    })
                  }
                />

              </div>

              <button
                type="button"
                className="submit-btn"
                onClick={handleLogin}
                disabled={loading}
              >
                {loading
                  ? "⏳ Logging in..."
                  : "🔑 Login"}
              </button>

              <p className="switch-text">
                Don't have an account?{" "}
                <span
                  onClick={() =>
                    setAuthMode("signup")
                  }
                >
                  Sign Up here
                </span>
              </p>

            </div>
          )}

          {/* ================================================= */}
          {/* RESTAURANT SIGNUP */}
          {/* ================================================= */}

          {authMode === "signup" &&
            userType === "restaurant" && (
              <div className="form-section">

                <h2 className="form-title">
                  🍽️ Restaurant Registration
                </h2>

                <p className="form-subtitle">
                  All details will be verified before
                  account activation
                </p>

                {/* GOOGLE */}
                <button
                  type="button"
                  className="google-btn"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                    width="20"
                  />

                  Sign up with Google
                </button>

                <div className="divider">
                  <span>or fill the form</span>
                </div>

                {/* OWNER DETAILS */}
                <div className="form-section-title">
                  👤 Owner Details
                </div>

                <div className="form-row">

                  <div className="form-group">

                    <label>
                      Owner Name *
                    </label>

                    <input
                      type="text"
                      placeholder="Full name"
                      value={restData.ownerName}
                      onChange={(e) =>
                        setRestData({
                          ...restData,
                          ownerName:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                  <div className="form-group">

                    <label>
                      Restaurant Name *
                    </label>

                    <input
                      type="text"
                      placeholder="Restaurant name"
                      value={
                        restData.restaurantName
                      }
                      onChange={(e) =>
                        setRestData({
                          ...restData,
                          restaurantName:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                </div>

                {/* EMAIL */}
                <div className="form-group">

                  <label>
                    📧 Business Email *
                  </label>

                  <input
                    type="email"
                    placeholder="business@restaurant.com"
                    value={restData.email}
                    onChange={(e) =>
                      setRestData({
                        ...restData,
                        email: e.target.value,
                      })
                    }
                  />

                </div>

                {/* BUSINESS DETAILS */}
                <div className="form-section-title">
                  🏢 Business Details
                </div>

                <div className="form-group">

                  <label>
                    📍 Restaurant Address *
                  </label>

                  <input
                    type="text"
                    placeholder="Full address with area, city"
                    value={restData.address}
                    onChange={(e) =>
                      setRestData({
                        ...restData,
                        address: e.target.value,
                      })
                    }
                  />

                </div>

                <div className="form-group">

                  <label>
                    📄 Business License Number *
                  </label>

                  <input
                    type="text"
                    placeholder="e.g. FSSAI/2024/MH/12345"
                    value={
                      restData.licenseNumber
                    }
                    onChange={(e) =>
                      setRestData({
                        ...restData,
                        licenseNumber:
                          e.target.value,
                      })
                    }
                  />

                </div>

                {/* LICENSE UPLOAD */}
                <div className="form-group">

                  <label>
                    📎 Upload Business License *
                  </label>

                  <div
                    className="upload-box"
                    onClick={() =>
                      document
                        .getElementById(
                          "licenseUpload"
                        )
                        .click()
                    }
                  >

                    {licensePreview ? (
                      <div className="upload-preview">

                        <img
                          src={licensePreview}
                          alt="License preview"
                        />

                        <p>
                          ✅ License uploaded!
                          Click to change
                        </p>

                      </div>
                    ) : (
                      <div className="upload-placeholder">

                        <span className="upload-icon">
                          📁
                        </span>

                        <p>
                          Click to upload FSSAI /
                          Business License
                        </p>

                        <small>
                          JPG, PNG, PDF accepted
                        </small>

                      </div>
                    )}

                  </div>

                  <input
                    id="licenseUpload"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={
                      handleLicenseUpload
                    }
                    style={{
                      display: "none",
                    }}
                  />

                </div>

                {/* PHONE */}
                <div className="form-section-title">
                  📱 Phone Verification
                </div>

                <div className="form-group">

                  <label>
                    Phone Number *
                  </label>

                  <div className="phone-row">

                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={restData.phone}
                      onChange={(e) =>
                        setRestData({
                          ...restData,
                          phone: e.target.value,
                        })
                      }
                      disabled={phoneVerified}
                    />

                    {!phoneVerified && (
                      <button
                        type="button"
                        className="otp-btn"
                        onClick={() =>
                          sendOTP(restData.phone)
                        }
                      >
                        {otpSent
                          ? "Resend OTP"
                          : "Send OTP"}
                      </button>
                    )}

                  </div>

                  {phoneVerified && (
                    <p className="verified-tag">
                      ✅ Phone Verified!
                    </p>
                  )}

                </div>

                {/* OTP */}
                {otpSent && !phoneVerified && (
                  <div className="form-group">

                    <label>
                      Enter OTP *
                    </label>

                    <div className="phone-row">

                      <input
                        type="text"
                        placeholder="Enter 6-digit OTP"
                        maxLength={6}
                        value={enteredOtp}
                        onChange={(e) =>
                          setEnteredOtp(
                            e.target.value
                          )
                        }
                      />

                      <button
                        type="button"
                        className="otp-btn verify"
                        onClick={verifyOTP}
                      >
                        Verify
                      </button>

                    </div>

                  </div>
                )}

                {/* PASSWORD */}
                <div className="form-section-title">
                  🔒 Set Password
                </div>

                <div className="form-row">

                  <div className="form-group">

                    <label>
                      Password *
                    </label>

                    <input
                      type="password"
                      placeholder="Min 6 characters"
                      value={
                        restData.password
                      }
                      onChange={(e) =>
                        setRestData({
                          ...restData,
                          password:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                  <div className="form-group">

                    <label>
                      Confirm Password *
                    </label>

                    <input
                      type="password"
                      placeholder="Repeat password"
                      value={
                        restData.confirmPassword
                      }
                      onChange={(e) =>
                        setRestData({
                          ...restData,
                          confirmPassword:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                </div>

                <div className="info-box">
                  ℹ️ Your license will be reviewed
                  by our team within{" "}
                  <strong>24 hours</strong>.
                  You'll receive an email once
                  approved.
                </div>

                <button
                  type="button"
                  className="submit-btn"
                  onClick={
                    handleRestaurantSignup
                  }
                  disabled={loading}
                >
                  {loading
                    ? "⏳ Registering..."
                    : "📝 Register Restaurant"}
                </button>

                <p className="switch-text">
                  Already registered?{" "}
                  <span
                    onClick={() =>
                      setAuthMode("login")
                    }
                  >
                    Login here
                  </span>
                </p>

              </div>
            )}

          {/* ================================================= */}
          {/* NGO SIGNUP */}
          {/* ================================================= */}

          {authMode === "signup" &&
            userType === "ngo" && (
              <div className="form-section">

                <h2 className="form-title">
                  🤝 NGO Registration
                </h2>

                <p className="form-subtitle">
                  NGO email must contain .org /
                  .ngo / .foundation / gmail.com
                  domain
                </p>

                {/* GOOGLE */}
                <button
                  type="button"
                  className="google-btn"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                    width="20"
                  />

                  Sign up with Google
                </button>

                <div className="divider">
                  <span>or fill the form</span>
                </div>

                {/* NGO DETAILS */}
                <div className="form-section-title">
                  🏢 NGO Details
                </div>

                <div className="form-group">

                  <label>
                    NGO Name *
                  </label>

                  <input
                    type="text"
                    placeholder="e.g. Help India Foundation"
                    value={ngoData.ngoName}
                    onChange={(e) =>
                      setNgoData({
                        ...ngoData,
                        ngoName: e.target.value,
                      })
                    }
                  />

                </div>

                {/* NGO EMAIL */}
                <div className="form-group">

                  <label>
                    📧 NGO Email *{" "}
                    <span className="email-hint">
                      (must be .org / .ngo /
                      .foundation / gmail.com)
                    </span>
                  </label>

                  <input
                    type="email"
                    placeholder="contact@helpindia.org"
                    value={ngoData.email}
                    onChange={(e) =>
                      setNgoData({
                        ...ngoData,
                        email: e.target.value,
                      })
                    }
                    className={
                      ngoData.email &&
                      !isValidNGOEmail(
                        ngoData.email
                      )
                        ? "input-error"
                        : ""
                    }
                  />

                  {ngoData.email &&
                    !isValidNGOEmail(
                      ngoData.email
                    ) && (
                      <p className="field-error">
                        ❌ Must be a valid NGO
                        email (.org / .ngo /
                        .foundation / gmail.com)
                      </p>
                    )}

                  {ngoData.email &&
                    isValidNGOEmail(
                      ngoData.email
                    ) && (
                      <p className="field-success">
                        ✅ Valid NGO email!
                      </p>
                    )}

                </div>

                {/* ADDRESS */}
                <div className="form-group">

                  <label>
                    📍 NGO Address *
                  </label>

                  <input
                    type="text"
                    placeholder="Full address"
                    value={ngoData.address}
                    onChange={(e) =>
                      setNgoData({
                        ...ngoData,
                        address: e.target.value,
                      })
                    }
                  />

                </div>

                {/* REGISTRATION NUMBER */}
                <div className="form-group">

                  <label>
                    📋 NGO Registration Number *
                  </label>

                  <input
                    type="text"
                    placeholder="e.g. MH/2019/0012345"
                    value={
                      ngoData.registrationNumber
                    }
                    onChange={(e) =>
                      setNgoData({
                        ...ngoData,
                        registrationNumber:
                          e.target.value,
                      })
                    }
                  />

                </div>

                {/* PHONE */}
                <div className="form-section-title">
                  📱 Phone Verification
                </div>

                <div className="form-group">

                  <label>
                    Phone Number *
                  </label>

                  <div className="phone-row">

                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={ngoData.phone}
                      onChange={(e) =>
                        setNgoData({
                          ...ngoData,
                          phone: e.target.value,
                        })
                      }
                      disabled={phoneVerified}
                    />

                    {!phoneVerified && (
                      <button
                        type="button"
                        className="otp-btn ngo-otp"
                        onClick={() =>
                          sendOTP(ngoData.phone)
                        }
                      >
                        {otpSent
                          ? "Resend OTP"
                          : "Send OTP"}
                      </button>
                    )}

                  </div>

                  {phoneVerified && (
                    <p className="verified-tag">
                      ✅ Phone Verified!
                    </p>
                  )}

                </div>

                {/* OTP */}
                {otpSent && !phoneVerified && (
                  <div className="form-group">

                    <label>
                      Enter OTP *
                    </label>

                    <div className="phone-row">

                      <input
                        type="text"
                        placeholder="Enter 6-digit OTP"
                        maxLength={6}
                        value={enteredOtp}
                        onChange={(e) =>
                          setEnteredOtp(
                            e.target.value
                          )
                        }
                      />

                      <button
                        type="button"
                        className="otp-btn verify ngo-verify"
                        onClick={verifyOTP}
                      >
                        Verify
                      </button>

                    </div>

                  </div>
                )}

                {/* PASSWORD */}
                <div className="form-section-title">
                  🔒 Set Password
                </div>

                <div className="form-row">

                  <div className="form-group">

                    <label>
                      Password *
                    </label>

                    <input
                      type="password"
                      placeholder="Min 6 characters"
                      value={
                        ngoData.password
                      }
                      onChange={(e) =>
                        setNgoData({
                          ...ngoData,
                          password:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                  <div className="form-group">

                    <label>
                      Confirm Password *
                    </label>

                    <input
                      type="password"
                      placeholder="Repeat password"
                      value={
                        ngoData.confirmPassword
                      }
                      onChange={(e) =>
                        setNgoData({
                          ...ngoData,
                          confirmPassword:
                            e.target.value,
                        })
                      }
                    />

                  </div>

                </div>

                <div className="info-box ngo-info">
                  ℹ️ Your .org email and
                  registration number will be
                  verified. Approval takes{" "}
                  <strong>24-48 hours</strong>.
                </div>

                <button
                  type="button"
                  className="submit-btn ngo-submit"
                  onClick={handleNGOSignup}
                  disabled={loading}
                >
                  {loading
                    ? "⏳ Registering..."
                    : "📝 Register NGO"}
                </button>

                <p className="switch-text">
                  Already registered?{" "}
                  <span
                    onClick={() =>
                      setAuthMode("login")
                    }
                  >
                    Login here
                  </span>
                </p>

              </div>
            )}

        </div>
      </div>

      {/* FOOTER */}
      <footer className="login-footer">

        <p>
          🌱 FoodBridge — Secure Verification
          System
        </p>

        <p>
          All registrations are manually verified
          by our team
        </p>

      </footer>

    </div>
  );
}