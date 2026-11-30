const LIVEPIX_API = "https://api.livepix.gg";
async function token() {
  const body = new URLSearchParams({grant_type:"client_credentials",client_id:process.env.LIVEPIX_CLIENT_ID,client_secret:process.env.LIVEPIX_CLIENT_SECRET,scope:"account:read wallet:read webhooks"});
  const r = await fetch("https://oauth.livepix.gg/oauth2/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
  if(!r.ok) throw new Error("LivePix OAuth failed: "+r.status);
  return (await r.json()).access_token;
}
async function sb(path,options={}) {
  const base=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!base||!key) throw new Error("Supabase environment is not configured");
  return fetch(base.replace(/\/$/,"")+"/rest/v1/"+path,{...options,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...(options.headers||{})}});
}
module.exports = async (req,res) => {
  if(req.method!=="POST") return res.status(405).json({error:"method_not_allowed"});
  try {
    const event=req.body||{}, resource=event.resource||{};
    if(event.event!=="new"||resource.type!=="payment"||!resource.id) return res.status(200).json({received:true,ignored:true});
    if(!process.env.LIVEPIX_CLIENT_ID||event.clientId!==process.env.LIVEPIX_CLIENT_ID) return res.status(401).json({error:"invalid_client"});
    const access=await token();
    const accountRes=await fetch(LIVEPIX_API+"/v2/account",{headers:{Authorization:"Bearer "+access}});
    if(!accountRes.ok) throw new Error("Unable to verify LivePix account");
    const account=await accountRes.json();
    if(account?.data?.id!==event.userId) return res.status(403).json({error:"wrong_livepix_account"});
    const paymentRes=await fetch(LIVEPIX_API+"/v2/payments/"+encodeURIComponent(resource.id),{headers:{Authorization:"Bearer "+access}});
    if(!paymentRes.ok) throw new Error("Unable to confirm payment: "+paymentRes.status);
    const payment=(await paymentRes.json()).data;
    const paidAt=Date.parse(payment?.createdAt||"");
    // Webhooks are retried by LivePix for up to 24 hours; reject stale IDs to prevent replaying old payments.
    if(!Number.isFinite(paidAt)||paidAt>Date.now()+5*60*1000||Date.now()-paidAt>48*60*60*1000) return res.status(200).json({received:true,ignored:true,reason:"outside_webhook_window"});
    if(!payment||payment.currency!=="BRL"||!Number.isInteger(Number(payment.amount))||Number(payment.amount)<=0) return res.status(200).json({received:true,ignored:true});
    const save=await sb("livepix_goal_events?on_conflict=livepix_payment_id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify({goal_id:"default",livepix_payment_id:String(payment.id),amount_cents:Number(payment.amount),currency:"BRL",paid_at:payment.createdAt||new Date().toISOString()})});
    if(!save.ok) throw new Error("Could not store confirmed payment: "+save.status+" "+(await save.text()));
    return res.status(200).json({received:true});
  } catch(e) {
    console.error("LivePix webhook:",e);
    return res.status(500).json({error:"webhook_processing_failed"});
  }
};