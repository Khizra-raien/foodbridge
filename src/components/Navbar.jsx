import React from "react";
import { Link } from "react-router-dom";

function Navbar() {
  return (
    <div style={styles.navbar}>
      <div style={styles.logo}>
        🌱 FoodBridge
      </div>

      <div>
        <Link to="/" style={styles.link}>Home</Link>
        <Link to="/restaurant" style={styles.link}>Restaurant</Link>
        <Link to="/ngo" style={styles.link}>NGO</Link>
      </div>
    </div>
  );
}

const styles = {
  navbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px 40px",
    background: "linear-gradient(90deg, #16a34a, #22c55e)",
    color: "white",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)"
  },
  logo: {
    fontSize: "22px",
    fontWeight: "bold"
  },
  link: {
    color: "white",
    marginLeft: "20px",
    textDecoration: "none",
    fontWeight: "500"
  }
};

export default Navbar;