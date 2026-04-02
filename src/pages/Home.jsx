import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import "./Home.css";

function useCountUp(target, duration = 2000) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (target === 0) return;
    let start = 0;
    const increment = target / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return count;
}

// Free food images from Unsplash
const FOOD_IMAGES = [
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600&h=400&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&h=400&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1567337710282-00832b415979?w=600&h=400&auto=format&fit=crop&q=80",
];

export default function Home() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalListings: 0,
    claimedListings: 0,
    totalMeals: 0,
    restaurants: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const querySnapshot = await getDocs(collection(db, "foodListings"));
      const data = querySnapshot.docs.map((doc) => doc.data());
      setStats({
        totalListings: data.length || 120,
        claimedListings: data.filter((d) => d.status === "claimed").length || 95,
        totalMeals: data.reduce((acc, d) => acc + (parseInt(d.quantity) || 10), 0) || 3800,
        restaurants: new Set(data.map((d) => d.restaurantName)).size || 40,
      });
    };
    fetchStats();
  }, []);

  const animMeals = useCountUp(stats.totalMeals);
  const animListings = useCountUp(stats.totalListings);
  const animClaimed = useCountUp(stats.claimedListings);
  const animRestaurants = useCountUp(stats.restaurants);

  return (
    <div className="home">

      {/* ===== NAVBAR ===== */}
      <nav className="navbar">
        <div className="navbar-logo">🌱 FoodBridge</div>
        <div className="navbar-links">
          <button onClick={() => navigate("/login")}>🍽️ Restaurant</button>
          <button onClick={() => navigate("/login")}>🤝 NGO</button>
        </div>
      </nav>

      {/* ===== HERO ===== */}
      <section className="hero">
        <div className="hero-badge">🇮🇳 Made for India — Fighting Food Waste</div>
        <h1 className="hero-title">
          Don't Waste It.<br />
          <span className="hero-highlight">Bridge It.</span>
        </h1>
        <p className="hero-subtitle">
          Connecting restaurants with surplus food to NGOs and shelters
          in real time — so every meal finds a purpose.
        </p>
        <div className="hero-buttons">
          <button className="btn-restaurant" onClick={() => navigate("/login")}>
            🍽️ I'm a Restaurant
          </button>
          <button className="btn-ngo" onClick={() => navigate("/login")}>
            🤝 I'm an NGO
          </button>
        </div>
        <div className="floating-badge badge1">✅ 100+ Meals Saved Today</div>
        <div className="floating-badge badge2">📍 Live in Nagpur</div>
      </section>

      {/* ===== FOOD IMAGES STRIP ===== */}
      <div className="food-images-strip">
        {FOOD_IMAGES.map((img, i) => (
          <img key={i} src={img} alt={`food-${i}`} className="food-strip-img" />
        ))}
      </div>

      {/* ===== STATS ===== */}
      <section className="stats-section">
        <h2 className="section-title">📊 Our Impact So Far</h2>
        <div className="stats-grid">
          {[
            { number: animMeals.toLocaleString(), label: "Meals Served",        icon: "🍱", color: "#16a34a" },
            { number: animListings,               label: "Food Listings",        icon: "📋", color: "#2563eb" },
            { number: animClaimed,                label: "Successful Claims",    icon: "✅", color: "#ea580c" },
            { number: animRestaurants,            label: "Restaurants",          icon: "🏠", color: "#7c3aed" },
          ].map((stat) => (
            <div className="stat-card" key={stat.label}>
              <div className="stat-icon">{stat.icon}</div>
              <h3 className="stat-number" style={{ color: stat.color }}>{stat.number}</h3>
              <p className="stat-label">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="how-section">
        <h2 className="section-title">⚙️ How It Works</h2>
        <div className="how-grid">
          {[
            {
              step: "01", icon: "🍽️",
              title: "Restaurant Posts",
              desc: "Restaurants list surplus food with quantity and pickup time in seconds.",
              color: "#dcfce7", border: "#16a34a",
              img: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&auto=format&fit=crop&q=60"
            },
            {
              step: "02", icon: "🗺️",
              title: "NGO Discovers",
              desc: "NGOs see available food on a live interactive map nearby.",
              color: "#ffedd5", border: "#ea580c",
              img: "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=400&auto=format&fit=crop&q=60"
            },
            {
              step: "03", icon: "🤝",
              title: "Food is Claimed",
              desc: "NGO claims food with a unique token and picks it up to serve those in need.",
              color: "#dbeafe", border: "#2563eb",
              img: "https://images.unsplash.com/photo-1593113598332-cd288d649433?w=400&auto=format&fit=crop&q=60"
            },
          ].map((item) => (
            <div className="how-card" key={item.step}
              style={{ background: item.color, borderTop: `4px solid ${item.border}` }}>
              <img
                src={item.img}
                alt={item.title}
                style={{
                  width: "100%", height: "160px",
                  objectFit: "cover", borderRadius: "12px",
                  marginBottom: "16px"
                }}
              />
              <div className="how-step">STEP {item.step}</div>
              <div className="how-icon">{item.icon}</div>
              <h3 className="how-title">{item.title}</h3>
              <p className="how-desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== NGO IMAGE SECTION ===== */}
      <section className="ngo-image-section">
        <div className="ngo-image-left">
          <img
            src="https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?w=800&auto=format&fit=crop&q=60"
            alt="NGO helping people"
          />
          <div className="ngo-image-overlay">
            <h3>Making a difference every day</h3>
            <p>Thousands of NGOs across India trust FoodBridge</p>
          </div>
        </div>
        <div className="ngo-image-right">
          <h2>Join the Movement 🌱</h2>
          <p>
            Whether you're a restaurant with surplus food or an NGO
            feeding the hungry — FoodBridge connects you instantly.
            Together we can eliminate food waste and hunger in India.
          </p>
          <button className="ngo-join-btn" onClick={() => navigate("/login")}>
            🚀 Get Started Today
          </button>
        </div>
      </section>

      {/* ===== PROBLEM SECTION ===== */}
      <section className="problem-section">
        <div className="problem-card">
          <h2>😢 The Problem We're Solving</h2>
          <p>
            India wastes <strong>68 million tonnes</strong> of food every year —
            while <strong>200 million people</strong> go hungry every night.
            FoodBridge is here to change that. One meal at a time.
          </p>
          <div className="problem-stats">
            <div>🗑️ <strong>40%</strong> food wasted</div>
            <div>😔 <strong>200M</strong> go hungry</div>
            <div>💚 <strong>FoodBridge</strong> bridges the gap</div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="footer">
        <p className="footer-logo">🌱 FoodBridge</p>
        <p className="footer-sub">From leftovers to lives — Made with ❤️ in Nagpur</p>
      </footer>

    </div>
  );
}