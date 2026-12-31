export const presentationCopy={
 en:{workTitle:'Lake of Art, Loch of Memory',firstSlide:'First Slide',lastSlide:'Last Slide',previous:'Previous Slide',next:'Next Slide',replayEffects:'Replay effects',slideNavigation:'Click the left or right half for the previous or next slide. Arrow keys change slides; Home and End jump to the endpoints. Space plays or pauses slide effects.'},
 zh:{workTitle:'艺湖，忆湖',firstSlide:'第一页',lastSlide:'最后一页',previous:'上一页',next:'下一页',replayEffects:'重播页内效果',slideNavigation:'点击左半区返回上一页，右半区进入下一页。方向键翻页，Home 和 End 跳至首页与末页，空格播放或暂停页内效果。'},
 'zh-Hant':{workTitle:'藝湖，憶湖',firstSlide:'第一頁',lastSlide:'最後一頁',previous:'上一頁',next:'下一頁',replayEffects:'重播頁內效果',slideNavigation:'點擊左半區返回上一頁，右半區進入下一頁。方向鍵翻頁，Home 和 End 跳至首頁與末頁，空白鍵播放或暫停頁內效果。'},
 ja:{workTitle:'芸術の湖、記憶の湖',firstSlide:'最初のスライド',lastSlide:'最後のスライド',previous:'前のスライド',next:'次のスライド',replayEffects:'効果を再生し直す',slideNavigation:'左半分で前へ、右半分で次へ。矢印キーで移動、Home と End で最初と最後へ。スペースで効果を再生・一時停止します。'},
 fr:{workTitle:'Lac de l’art, loch de la mémoire',firstSlide:'Première diapositive',lastSlide:'Dernière diapositive',previous:'Diapositive précédente',next:'Diapositive suivante',replayEffects:'Rejouer les effets',slideNavigation:'Cliquez à gauche pour revenir ou à droite pour avancer. Les flèches changent de diapositive ; Début et Fin vont aux extrémités. Espace lance ou suspend les effets.'}
};
const emptyComments={en:'No public comments yet.',zh:'还没有公开评论。','zh-Hant':'還沒有公開留言。',ja:'公開コメントはまだありません。',fr:'Aucun commentaire public pour le moment.'};
for(const [language,text] of Object.entries(emptyComments))presentationCopy[language].noPublicComments=text;

const privateDisabled={en:'Private feedback is temporarily disabled. You can post a public comment.',zh:'私信评论暂时关闭，你可以发表公开评论。','zh-Hant':'私人留言暫時關閉，你可以發表公開留言。',ja:'非公開メッセージは一時停止中です。公開コメントをご利用ください。',fr:'Les messages privés sont temporairement désactivés. Vous pouvez publier un commentaire public.'};
for(const [language,text] of Object.entries(privateDisabled))presentationCopy[language].privateDisabled=text;

const navigationHints={en:'Click either side to change slides. Space plays or pauses effects.',zh:'点击左右两侧翻页；空格播放或暂停效果。','zh-Hant':'點擊左右兩側翻頁；空白鍵播放或暫停效果。',ja:'左右をクリックして移動。スペースで効果を再生・一時停止。',fr:'Cliquez sur les côtés pour changer de diapositive. Espace lance ou suspend les effets.'};
for(const [language,text] of Object.entries(navigationHints))presentationCopy[language].slideNavigationHint=text;
