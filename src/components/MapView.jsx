import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";

// Fix broken marker icons in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require("leaflet/dist/images/marker-icon-2x.png"),
  iconUrl: require("leaflet/dist/images/marker-icon.png"),
  shadowUrl: require("leaflet/dist/images/marker-shadow.png"),
});

// Nagpur coordinates as default center
const NAGPUR_CENTER = [21.1458, 79.0882];

export default function MapView({ listings }) {
  return (
    <div className="mt-8 rounded-2xl overflow-hidden shadow-lg border border-green-100">
      <h3 className="text-lg font-bold text-green-700 px-4 py-3 bg-green-50">
        🗺️ Food Available Near You
      </h3>
      <MapContainer
        center={NAGPUR_CENTER}
        zoom={13}
        style={{ height: "400px", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {listings
          .filter((food) => food.status === "available")
          .map((food) => (
            <Marker
              key={food.id}
              position={food.coordinates || NAGPUR_CENTER}
            >
              <Popup>
                <div style={{ minWidth: "180px" }}>
                  <h4 style={{ color: "#16a34a", fontWeight: "700" }}>
                    🍽️ {food.foodItem}
                  </h4>
                  <p>🏠 {food.restaurantName}</p>
                  <p>📦 {food.quantity}</p>
                  <p>📍 {food.location}</p>
                  <p>⏰ Pickup: {food.pickupTime}</p>
                  <span style={{
                    background: "#dcfce7",
                    color: "#16a34a",
                    padding: "2px 8px",
                    borderRadius: "20px",
                    fontSize: "12px",
                    fontWeight: "600"
                  }}>
                    ✅ Available
                  </span>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}