/* Classic script: the layout and explanation remain usable when file:// blocks modules.
   This never simulates a session or bypasses authentication. */
(() => {
  if (location.protocol !== 'file:') return;
  const copy = {
    en: ['Login', 'This interactive experience requires the local development server or the deployed website. Opening the HTML file directly supports only the static page layout.'],
    'zh-CN': ['登录', '交互体验需要通过本地开发服务或正式网站打开。直接双击 HTML 文件只能预览静态排版。'],
    'zh-Hant': ['登入', '互動體驗需要透過本機開發服務或正式網站開啟。直接開啟 HTML 檔案只能預覽靜態排版。'],
    ja: ['ログイン', 'この体験はローカル開発サーバーまたは公開サイトから開いてください。HTMLファイルを直接開く場合は、静的なレイアウトのみ表示できます。'],
    fr: ['Connexion', 'Ouvrez cette expérience depuis le serveur de développement local ou le site publié. Un fichier HTML ouvert directement ne permet que de prévisualiser la mise en page statique.']
  };
  const recovery = document.querySelector('#experienceGate [data-ui=recovery]');
  if (recovery) recovery.hidden = true;
  function update() {
    const [label, message] = copy[document.documentElement.lang] || copy.en;
    const status = document.getElementById('gateStatus');
    if (status) status.textContent = message;
    for (const id of ['enterNote', 'identityFallback']) {
      const button = document.getElementById(id);
      if (button) { button.textContent = label; button.disabled = true; }
    }
  }
  update();
  document.addEventListener('studio:language-change', update);
})();
