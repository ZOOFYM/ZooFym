// Supabase Edge Function "research-assistant". Deploy with JWT verification switched off: every action
// begins with a database call (ai_take / ai_status) that checks the signed-in person's own login and role.
import { handle } from "./handler.ts";

Deno.serve((req: Request) => handle(req, { env: (n) => Deno.env.get(n), fetch }));
