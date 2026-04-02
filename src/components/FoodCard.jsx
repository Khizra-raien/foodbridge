export default function FoodCard({ food, onClaim }) {
  return (
    <div className="food-card">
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

      {/* Show Token if claimed */}
      {food.status === "claimed" && food.tokenId && (
        <div className="token-box">
          <p className="token-label">🎫 Verification Token</p>
          <p className="token-id">{food.tokenId}</p>
          <p className="token-hint">Show this to restaurant for verification</p>
        </div>
      )}

      {food.status === "available" && (
        <button
          className="ngo-claim-btn"
          onClick={() => onClaim(food.id)}
        >
          🤝 Claim This Food
        </button>
      )}
    </div>
  );
}