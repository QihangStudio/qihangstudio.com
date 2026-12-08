// Server-only policy. Rules match content rather than the selected UI language.
export const defaults = [
  {id:'en-threat',language:'en',pattern:'\\b(?:i\\s+(?:will|am going to)\\s+(?:kill|murder)\\s+you|kill yourself)\\b',action:'block'},
  {id:'en-slur',language:'en',pattern:'\\bn[i1!|]gg(?:er|a)s?\\b',action:'block'},
  {id:'en-abuse',language:'en',pattern:'\\b(?:motherfucker|cocksucker)s?\\b',action:'block'},
  {id:'fr-slur',language:'fr',pattern:'\\b(?:n[èeé]gr(?:es?|esses?)|bougnoules?)\\b',action:'block'},
  {id:'fr-threat',language:'fr',pattern:'\\bje (?:vais te (?:tuer|massacrer)|te tuerai|vais vous tuer|vous tuerai)\\b',action:'block'},
  {id:'zh-abuse',language:'zh',pattern:'(?:操你妈|肏你妈|操你媽|肏你媽|去死吧|杀光你们|殺光你們|支那猪|支那豬|我(?:要|会|會)(?:杀|殺)(?:了)?你)',action:'block'},
  {id:'ja-abuse',language:'ja',pattern:'(?:死ね|くたばれ|殺してやる|チョン公|(?:お前|あなた).{0,4}殺(?:す|して))',action:'block'},
  {id:'uncertain',language:'mixed',pattern:'(?:\\byou (?:are|re) (?:an? )?(?:idiot|stupid)\\b|\\b(?:slur|connards?)\\b|殺す|杀人|殺人|ばか(?!り)|バカ(?!ンス)|傻逼)',action:'review'}
];
export function normalize(text) {
 return text.normalize('NFKC').toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu,'').replace(/[аɑ]/gu,'a').replace(/[еε]/gu,'e').replace(/[іı]/gu,'i').replace(/[оο]/gu,'o').replace(/[с]/gu,'c').replace(/[х]/gu,'x');
}
export function moderate(text, kind='comment', overrides=[]) {
 const normalized=normalize(text), spaced=normalized.replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const cjk=normalized.replace(/(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[^\p{L}\p{N}]*(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'');
 // Join punctuated or single-letter obfuscation without collapsing innocent whole words.
 const joined=normalized.replace(/(?:\b[\p{L}\p{N}][\s._*\-]+){2,}[\p{L}\p{N}]\b/gu,m=>m.replace(/[\s._*\-]/g,''));
 const joinedPunctuation=normalized.replace(/(?<=[\p{L}\p{N}])[._*\-]+(?=[\p{L}\p{N}])/gu,'');
 const leet=joinedPunctuation.replace(/[03457]/g,c=>({'0':'o','3':'e','4':'a','5':'s','7':'t'}[c]));
 const variants=[normalized,spaced,cjk,joined,joinedPunctuation,leet];
 const rules=new Map(defaults.map(r=>[r.id,r]));overrides.forEach(r=>rules.set(r.id,r));
 let result={status:'approved',reason:''};
 for(const r of rules.values()) {
  if(r.enabled===0)continue;
  const regex=new RegExp(r.pattern,'iu');
  if(!variants.some(v=>regex.test(v)))continue;
  // Discussion of harmful language is reviewable, never automatically published or erased.
  const academic=/(?:quotation|quoted|discuss|historical|linguistic|citation|histoire|étude|artwork|painting|title|œuvre|tableau|作品|画作|絵画|題名|引用|歴史|历史|歷史|研究)/iu.test(normalized);
  if(r.action==='block'&&!academic)return {status:'blocked',reason:r.id};
  result={status:'pending',reason:r.id};
 }
 if((normalized.match(/https?:\/\//g)||[]).length>2||(normalized.match(/@/g)||[]).length>5)return {status:'pending',reason:'spam-pattern'};
 if(kind==='nickname'&&variants.some(value=>/(?:\b(?:admin(?:istrator)?|moderator|official|site\s*owner)\b|管理员|管理員|管理者|公式|官方|站长|站長|administrateur|modérateur|qihang\s*studio)/iu.test(value)))return {status:'blocked',reason:'impersonation'};
 return result;
}
