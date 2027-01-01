import { supabase } from "@/integrations/supabase/client";

import { MAX_FEATURED_SLOTS } from "@/lib/featuredLimits";

export { MAX_FEATURED_SLOTS };

/**
 * How many featured slots are taken right now (not counting `excludeId`, a listing that may
 * already hold one). Returns null when the count cannot be read: callers then let the server decide.
 */
export async function countActiveFeatured(excludeId?: string): Promise<number | null> {
  try {
    const now = new Date().toISOString();
    let q = supabase
      .from("partners_public" as never)
      .select("id", { count: "exact", head: true })
      .eq("featured", true)
      .or(`boosted_until.is.null,boosted_until.gt.${now}`);
    if (excludeId) q = q.neq("id", excludeId);
    const { count, error } = await q;
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}

/** True when a paid featured slot is free. Unknown (null) counts as free: the server is the final check. */
export async function hasFreeFeaturedSlot(excludeId?: string): Promise<boolean> {
  const taken = await countActiveFeatured(excludeId);
  return taken === null || taken < MAX_FEATURED_SLOTS;
}
