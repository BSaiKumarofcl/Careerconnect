import {useEffect, useMemo, useState} from "react";
import {Link} from "react-router-dom";
import L from "leaflet";
import {MapContainer, Marker, Popup, TileLayer, useMap} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {apiRequest} from "../services/api";

const mapPin = L.divIcon({
    className: "job-map-marker",
    html: '<span class="job-map-marker-dot"></span>',
    iconSize: [24, 24],
    iconAnchor: [12, 12]
});

function readCachedPlaces() {
    try {
        const cached = JSON.parse(localStorage.getItem("careerconnect-map-places") || "{}");
        if (!cached || Array.isArray(cached) || typeof cached !== "object") return {};
        return Object.fromEntries(Object.entries(cached).filter(([, place]) =>
            Number.isFinite(place?.latitude) &&
            Number.isFinite(place?.longitude) &&
            Math.abs(place.latitude) <= 90 &&
            Math.abs(place.longitude) <= 180
        ));
    } catch {
        localStorage.removeItem("careerconnect-map-places");
        return {};
    }
}

function MapBounds({markers}) {
    const map = useMap();

    useEffect(() => {
        if (!markers.length) return;
        const bounds = L.latLngBounds(markers.map(({latitude, longitude}) => [latitude, longitude]));
        map.fitBounds(bounds, {padding: [44, 44], maxZoom: markers.length === 1 ? 10 : 7});
    }, [map, markers]);

    return null;
}

function JobMap({jobs}) {
    const [places, setPlaces] = useState(readCachedPlaces);
    const [failedPlaces, setFailedPlaces] = useState(() => new Set());
    const [loading, setLoading] = useState(false);
    const [mapError, setMapError] = useState("");

    const groups = useMemo(() => {
        const grouped = new Map();
        for (const job of jobs) {
            const location = job.location?.trim();
            if (!location || /^(remote|worldwide|anywhere)$/i.test(location)) continue;
            const key = location.toLowerCase();
            if (!grouped.has(key)) grouped.set(key, {location, jobs: []});
            grouped.get(key).jobs.push(job);
        }
        return [...grouped.values()].slice(0, 8);
    }, [jobs]);

    useEffect(() => {
        let cancelled = false;
        async function resolveNextPlace() {
            await Promise.resolve();
            if (cancelled) return;
            const group = groups.find((candidate) => {
                const key = candidate.location.toLowerCase();
                return !places[key] && !failedPlaces.has(key);
            });
            if (!group) {
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const result = await apiRequest(`/locations/geocode?location=${encodeURIComponent(group.location)}`);
                if (cancelled) return;
                const location = group.location.toLowerCase();
                if (!result.found) {
                    setMapError("Some job locations could not be placed on the map.");
                    setFailedPlaces((current) => new Set(current).add(location));
                    setLoading(false);
                    return;
                }
                const place = {latitude: result.latitude, longitude: result.longitude};
                const cached = readCachedPlaces();
                cached[location] = place;
                localStorage.setItem("careerconnect-map-places", JSON.stringify(cached));
                setPlaces((current) => ({...current, [location]: place}));
            } catch {
                if (!cancelled) {
                    setMapError("Some job locations could not be placed on the map.");
                    setFailedPlaces((current) => new Set(current).add(group.location.toLowerCase()));
                }
            }
            if (!cancelled) setLoading(false);
        }

        resolveNextPlace();
        return () => { cancelled = true; };
    }, [failedPlaces, groups, places]);

    const markers = useMemo(() => groups.flatMap((group) => {
        const place = places[group.location.toLowerCase()];
        return place ? [{...place, ...group}] : [];
    }), [groups, places]);

    return (
        <section className="map-panel" aria-label="Map of job locations">
            <header className="map-panel-header">
                <div><span className="eyebrow">Explore by location</span><h2>Jobs on the map</h2></div>
                <span className="map-count">{markers.length} locations</span>
            </header>
            <div className="job-map">
                <MapContainer center={[20, 0]} zoom={2} scrollWheelZoom>
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapBounds markers={markers} />
                    {markers.map((marker) => (
                        <Marker
                            key={marker.location.toLowerCase()}
                            position={[marker.latitude, marker.longitude]}
                            icon={mapPin}
                        >
                            <Popup>
                                <div className="map-popup">
                                    <strong>{marker.location}</strong>
                                    {marker.jobs.map((job) => (
                                        <div className="map-popup-job" key={job.mapKey}>
                                            <span>{job.title}</span>
                                            <small>{job.company}</small>
                                            {job.external ? (
                                                <a href={job.url} target="_blank" rel="noreferrer">View on {job.source} ↗</a>
                                            ) : (
                                                <Link to={`/jobs/${job.id}`}>View role →</Link>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </Popup>
                        </Marker>
                    ))}
                </MapContainer>
                {loading && <span className="map-loading">Finding job locations…</span>}
                {!loading && !markers.length && <span className="map-empty">No mappable job locations yet.</span>}
            </div>
            {mapError && <p className="map-note">{mapError} Showing locations as text in the job list.</p>}
            <p className="map-attribution-note">Map data © OpenStreetMap contributors. Locations reflect the precision supplied by each job source.</p>
        </section>
    );
}

export default JobMap;
