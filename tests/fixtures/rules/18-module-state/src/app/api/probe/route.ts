// Deliberately wrong (rule 18): a route handler's module holds a set every request adds to, and
// it imports the browser's player, so the player's count would be the server's. Never served.
import { nextPlay } from "../../../lib/replay/player";

const seen = new Set<string>();

export function GET(request: Request): Response {
  seen.add(request.url);
  return Response.json({ seen: seen.size, play: nextPlay() });
}
