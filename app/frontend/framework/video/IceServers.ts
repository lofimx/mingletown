const FALLBACK: RTCConfiguration = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };

let cached: Promise<RTCConfiguration> | null = null;

/** STUN/TURN servers from /api/ice_servers (fetched once per page). */
export function iceServers(): Promise<RTCConfiguration> {
  cached ??= fetch("/api/ice_servers", { credentials: "same-origin" })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((data: { ice_servers: RTCIceServer[] }) => ({ iceServers: data.ice_servers }))
    .catch((e: unknown) => {
      console.warn("[WebRTC] Using fallback ICE servers:", e);
      return FALLBACK;
    });
  return cached;
}
