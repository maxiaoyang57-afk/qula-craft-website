import fs from 'node:fs';
const sha=process.env.EXPECTED_HEAD;
if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('Missing exact PR head');
if(!process.env.VERCEL_TOKEN)throw Error('Vercel credential unavailable');
const url=new URL('https://api.vercel.com/v6/deployments');
url.searchParams.set('projectId','prj_TquN2xczQTju0lCD5Hu4WuTkPA22');
url.searchParams.set('teamId','team_oHAx8aiSgoTCj9qaFpP3AytT');
url.searchParams.set('sha',sha);url.searchParams.set('limit','20');
for(let attempt=0;attempt<60;attempt++){
 const response=await fetch(url,{headers:{Authorization:'Bearer '+process.env.VERCEL_TOKEN}});
 if(!response.ok)throw Error('Vercel deployment lookup returned '+response.status);
 const data=await response.json();
 const deployment=data.deployments?.find(d=>d.meta?.githubCommitSha===sha&&d.target!=='production');
 if(deployment?.state==='READY'){
  if(!/^[a-z0-9.-]+\.vercel\.app$/.test(deployment.url))throw Error('Unexpected Preview host');
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'url=https://'+deployment.url+'\n');
  console.log('Resolved READY Preview for exact PR head '+sha);process.exit(0);
 }
 if(deployment&&['ERROR','CANCELED'].includes(deployment.state))throw Error('Preview build '+deployment.state);
 await new Promise(r=>setTimeout(r,10000));
}
throw Error('Timed out awaiting exact Preview');
