import {fileURLToPath} from 'node:url';
import QRCode from 'qrcode';
import {WORK_SHARE_URL} from '../../frontend/assets/interactive/share-model.js';
await QRCode.toFile(fileURLToPath(new URL('../../frontend/assets/share/lalm-qr.png',import.meta.url)),WORK_SHARE_URL,{type:'png',width:448,margin:4,errorCorrectionLevel:'M',color:{dark:'#111111',light:'#ffffff'}});

const {galleryArtworks}=await import('../../frontend/assets/gallery-catalog.js');
for(const work of galleryArtworks)await QRCode.toFile(fileURLToPath(new URL('../../frontend/assets/share/gallery-'+work.id+'-qr.png',import.meta.url)),'https://qihangstudio.com/gallery/#artwork-'+work.id,{type:'png',width:448,margin:4,errorCorrectionLevel:'M',color:{dark:'#111111',light:'#ffffff'}});
