// Dinkabalen private publishing endpoint. Disabled until a publisher is allowlisted.
// Never embed project secrets in Admin HTML or GitHub Pages.
import { withSupabase } from "npm:@supabase/server@1.9.2";
import manifest from "./manifest.json" with {type: "json"};
import { validateSnapshot } from "./validate-snapshot.mjs";

const reply = (status, body) => Response.json(body, {
  status, headers: {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
});

export default {
  fetch: withSupabase({auth: "user"}, async (request, ctx) => {
    if (request.method !== "POST") return reply(405,{error:"method_not_allowed"});
    const id=ctx.userClaims?.id;
    if (!id) return reply(401,{error:"unauthorized"});
    // Authorization is looked up on every request; user-editable metadata is ignored.
    const {data:allowed,error:allowError}=await ctx.supabaseAdmin.rpc(
      "is_dinkabalen_publisher",{p_user_id:id});
    if (allowError) return reply(503,{error:"authorization_unavailable"});
    if (allowed !== true) return reply(403,{error:"publisher_not_approved"});
    const contentLength=Number(request.headers.get("content-length")||"0");
    if (contentLength > 262144) return reply(413,{error:"payload_too_large"});
    let payload;
    try {
      const raw=await request.text();
      if (raw.length > 262144) return reply(413,{error:"payload_too_large"});
      payload=JSON.parse(raw);
    } catch {return reply(400,{error:"invalid_json"});}
    const expected=payload?.expectedCloudRevision;
    const snapshot=payload?.snapshot;
    if (!Number.isSafeInteger(expected) || expected < 0 || expected >= Number.MAX_SAFE_INTEGER)
      return reply(400,{error:"invalid_expected_revision"});
    const problems=validateSnapshot(snapshot,manifest);
    if (problems.length) return reply(422,{error:"invalid_snapshot",issues:problems.slice(0,15)});
    const {data:last,error:readError}=await ctx.supabaseAdmin
      .from("player_publications")
      .select("revision,source_revision,snapshot")
      .order("revision",{ascending:false}).limit(1).maybeSingle();
    if (readError) return reply(503,{error:"publication_state_unavailable"});
    const current=last ? Number(last.revision) : 0;
    if (current !== expected) return reply(409,{error:"stale_publication",currentRevision:current});
    if (last && last.snapshot?.sourceInstanceId !== snapshot.sourceInstanceId)
      return reply(409,{error:"different_authoritative_device"});
    if (last && snapshot.sourceRevision <= Number(last.source_revision))
      return reply(409,{error:"stale_source_revision"});
    // Server, not client, computes the digest of the immutable public snapshot.
    const digest=new Uint8Array(await crypto.subtle.digest(
      "SHA-256",new TextEncoder().encode(JSON.stringify(snapshot))));
    const checksum=Array.from(digest,n=>n.toString(16).padStart(2,"0")).join("");
    // Concurrent requests racing from the same expected revision contend for
    // this unique PK. Exactly one insert wins; others return 409, never overwrite.
    const {data:created,error:writeError}=await ctx.supabaseAdmin
      .from("player_publications")
      .insert({revision:current+1,event_id:manifest.eventId,
        source_revision:snapshot.sourceRevision,source_sha256:checksum,snapshot})
      .select("revision,published_at").single();
    if (writeError) return reply(writeError.code==="23505"?409:503,
      {error:writeError.code==="23505"?"publication_conflict":"publication_write_unavailable"});
    return reply(201,{revision:created.revision,publishedAt:created.published_at,
      sourceSha256:checksum});
  })
};
