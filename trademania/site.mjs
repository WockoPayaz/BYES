import { project } from "../src/accountConfig";
import { client } from "../src/auth/config";
import { start } from "./ui.mjs";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif";
import "@fontsource/ibm-plex-mono/500.css";
const remote = new URLSearchParams(location.search).has("match");
start(remote ? async cmd => {
  if(!client || (import.meta.env.VITE_PROD_TRADEMANIA!=="true" && !import.meta.env.DEV))throw Error("Match access is disabled on this deployment.");
  const token=(await client.auth.getSession()).data.session?.access_token;
  if(!token)throw Error("Sign in through the BYES portal first.");
  const response=await fetch(project+"/functions/v1/trademania", {method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(cmd),cache:"no-store"});
  const body=await response.json();
  if(!response.ok)throw Error(body.error || "Market unavailable");
  return body;
} : null);
