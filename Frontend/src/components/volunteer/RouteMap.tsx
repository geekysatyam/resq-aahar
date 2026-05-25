import { MapContainer, TileLayer, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type LatLngTuple = [number, number];

type Props = {
  polyline: LatLngTuple[] | null | undefined;
  className?: string;
};

export function RouteMap({ polyline, className }: Props) {
  if (!polyline?.length) return null;
  const positions = polyline.map(([lat, lng]) => [lat, lng] as LatLngTuple);
  const mid = positions[Math.floor(positions.length / 2)]!;

  return (
    <div className={className ?? "h-[260px] rounded-lg overflow-hidden border z-0 relative"}>
      <MapContainer center={mid} zoom={13} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Polyline positions={positions} pathOptions={{ color: "hsl(145,60%,35%)", weight: 5 }} />
      </MapContainer>
    </div>
  );
}
