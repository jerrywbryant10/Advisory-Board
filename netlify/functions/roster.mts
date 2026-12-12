// GET /api/cast  ->  the standing cast for the "Meet the cast" page.
// No AI call and nothing private (all personas are fictional), so no access code is needed.
import type { Config } from "@netlify/functions";
import { publicCast } from "../lib/cast.mts";

export default async () =>
  Response.json(publicCast(), { headers: { "cache-control": "public, max-age=300" } });

export const config: Config = {
  path: "/api/cast",
  method: "GET",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
