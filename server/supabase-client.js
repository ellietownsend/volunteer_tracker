import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseURL = process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY;

if (!supabaseURL || !supabaseKey) {
  throw new Error("Missing Supabase env vars for server");
}

export default createClient(supabaseURL, supabaseKey);
