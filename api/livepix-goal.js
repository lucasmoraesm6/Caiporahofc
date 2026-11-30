async function sb(path) {
  const base=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!base||!key) throw new Error("Supabase environment is not configured");
  return fetch(base.replace(/\/$/,"")+"/rest/v1/"+path,{headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"}});
}
module.exports = async (req,res) => {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
  res.setHeader("Cache-Control","no-store, max-age=0");
  if(req.method==="OPTIONS") return res.status(204).end();
  if(req.method!=="GET") return res.status(405).json({error:"method_not_allowed"});
  try {
    const goalId=String(req.query.goalId||"default").slice(0,64);
    if(!/^[a-zA-Z0-9_-]+$/.test(goalId)) return res.status(400).json({error:"invalid_goal_id"});
    const r=await sb("rpc/livepix_goal_total",{method:"POST",body:JSON.stringify({p_goal_id:goalId})});
    if(!r.ok) throw new Error("Supabase query failed: "+r.status);
    const total=Number(await r.text());
    return res.status(200).json({goal_id:goalId,total_cents:Number.isFinite(total)?total:0,currency:"BRL",updated_at:new Date().toISOString()});
  } catch(e) {
    console.error("LivePix goal API:",e);
    return res.status(503).json({error:"goal_unavailable"});
  }
};