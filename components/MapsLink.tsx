export default function MapsLink({
  latitude,
  longitude,
  address,
}: {
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
}) {
  const point =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  const query = point ? latitude + "," + longitude : address?.trim();
  if (!query) return null;
  return (
    <a
      className="company-button self-start"
      href={
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(query)
      }
      target="_blank"
      rel="noopener noreferrer"
    >
      View on Google Maps ↗
    </a>
  );
}
