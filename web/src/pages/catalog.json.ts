import { raw } from "../data";

export function GET() {
  return new Response(raw, { headers: { "Content-Type": "application/json" } });
}
