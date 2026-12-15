/**
 * Exactly one side of each pair creates the WebRTC offer: the name that sorts
 * first (case-insensitively). The other side asks it to ("request_offer").
 * This avoids offer glare when both sides start a connection at once.
 */
export function shouldInitiate(localUsername: string, remoteUsername: string): boolean {
  return localUsername.toLowerCase() < remoteUsername.toLowerCase();
}

/** Signal types relayed between peers by the server. */
export const SIGNAL_TYPES = ["request_offer", "offer", "answer", "ice", "media_state", "call_group", "call_ended"] as const;
export type SignalType = (typeof SIGNAL_TYPES)[number];

/** What a peer tells others about its outgoing media, for tile indicators. */
export interface MediaState {
  readonly mic: boolean;
  readonly camera: boolean;
}
