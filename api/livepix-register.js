async function getToken(){
  const body=new URLSearchParams({grant_type:"client_credentials",client_id:process.env.LIVEPIX_CLIENT_ID,client_secret:process.env.LIVEPIX_CLIENT_SECRET,scope:"account:read wallet:read webhooks"});
  const r=await fetch("https://oauth.livepix.gg/oauth2/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
  if(!r.ok) throw new Error("LivePix OAuth failed: "+r.status);
  return (await r.json()).access_token;
}
module.exports=async(req,res)=>{
  if(req.method!=="POST") return res.status(405).json({error:"method_not_allowed"});
  const supplied=req.headers["x-setup-key"];
  if(!process.env.LIVEPIX_SETUP_KEY||!supplied||supplied!==process.env.LIVEPIX_SETUP_KEY) return res.status(401).json({error:"unauthorized"});
  try{
    const url=process.env.LIVEPIX_WEBHOOK_URL;
    if(!url||!/^https:\/\//i.test(url)) return res.status(500).json({error:"Configure LIVEPIX_WEBHOOK_URL in Vercel"});
    const access=await getToken();
    const list=await fetch("https://api.livepix.gg/v2/webhooks?page=1&limit=100",{headers:{Authorization:"Bearer "+access}});
    if(!list.ok) throw new Error("Unable to list webhooks: "+list.status);
    const existing=(await list.json()).data||[];
    if(existing.some(x=>x.url===url)) return res.status(200).json({ok:true,already_registered:true,url});
    const created=await fetch("https://api.livepix.gg/v2/webhooks",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({url})});
    if(!created.ok) throw new Error("Unable to register webhook: "+created.status+" "+(await created.text()));
    return res.status(200).json({ok:true,already_registered:false,url,webhook:await created.json()});
  }catch(e){console.error("LivePix webhook registration:",e);return res.status(502).json({error:"registration_failed",message:e.message});}
};