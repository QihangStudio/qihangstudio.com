// Preparation only. Never starts Wrangler, sends mail, deploys, or connects to D1.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const recipient=process.argv[2]?.trim().toLowerCase();
if(!recipient||!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(recipient))throw new Error('Pass the explicitly approved, Cloudflare-verified test recipient. There is no default recipient. Preparation does not authorize sending.');
const config=JSON.parse(await readFile(path.join(root,'wrangler.jsonc'),'utf8'));
config.main=path.join(root,config.main);
config.assets={...config.assets,directory:path.join(root,config.assets.directory)};
config.vars={...config.vars,OWNER_EMAIL:recipient,LOCAL_DEV:'true',SITE_ORIGIN:'http://127.0.0.1:8791'};
config.d1_databases=config.d1_databases.map(db=>({...db,remote:false,migrations_dir:path.join(root,db.migrations_dir)}));
config.send_email=config.send_email.map(binding=>({...binding,remote:true,destination_address:recipient}));
delete config.routes;delete config.route;delete config.triggers;
config.workers_dev=false;config.preview_urls=false;config.dev={ip:'127.0.0.1',port:8791};
const directory=path.join(root,'private/email-remote-test');await mkdir(directory,{recursive:true,mode:0o700});
await writeFile(path.join(directory,'wrangler.jsonc'),JSON.stringify(config,null,2)+'\n',{mode:0o600});
await writeFile(path.join(directory,'README.txt'),'LOCAL-ONLY controlled email test configuration. NEVER DEPLOY THIS FILE.\nEMAIL remote=true sends REAL mail, restricted to the approved recipient. DB remote=false; use isolated persistence.\nDo not launch or submit signup until explicitly authorized to send. No new public test endpoint is added.\nSee backend/EMAIL-SENDING.md for instructions.\n',{mode:0o600});
console.log('Prepared ignored private/email-remote-test/wrangler.jsonc. No connection or email sent. Explicit approval to send is still required.');
