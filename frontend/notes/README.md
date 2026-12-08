# Personal Notes 内容维护

## 入口与原稿

Personal Notes 位于 `/notes/`（`index.html`）。Me & Art 默认折叠；展开后按 01–06 的原稿顺序列出六篇文章。旧合集 URL 经原 About 锚点兼容跳转到新入口。

| 序号 | 中文标题 | 阅读路由 | 原稿目录（均位于项目根目录 `private/frontend/notes/me-and-art/`） |
| --- | --- | --- | --- |
| 01 | 落笔之前 | `before-the-next-stroke/` | `01 Before the Next Stroke/` |
| 02 | 迷雾之中 | `within-the-mist/` | `02 Within the Mist/` |
| 03 | 坠入记忆的汪洋 | `falling-into-the-oceanic-expanse-of-memory/` | `03 Falling into the Oceanic Expanse of Memory/` |
| 04 | 这里的符号丝线交织 | `the-signifiers-here-are-chained/` | `04 The Signifiers Here are Chaîned/` |
| 05 | 纵使万迹皆可循，唯有前路渺如霭 | `though-the-past-leaves-a-trail-the-future-wears-a-veil/` | `05 Though the Past Leaves a Trail, the Future Wears a Veil/` |
| 06 | 吾之落笔在何方？ | `whither-shall-my-next-stroke-fall/` | `06 Whither Shall My Next Stroke Fall?/` |

每个目录都有作者提供的 EN／CN Word 原稿。04 的两个文件名仍为 `Falling into the Oceanic Expanse of Memory CN.docx`／`EN.docx`，但正文标题及内容确为 04；网页以正文为准，没有改名或修改原文件。目录里的 Coming Soon 保留在现有层级。

## 原文与翻译

每篇阅读页都包含 en、zh、zh-Hant、ja、fr 五个静态模板，使用同一个 URL 和既有语言切换逻辑。简中内部语言代码为 `zh`，正文使用 `lang="zh-CN"`；繁中使用 `zh-Hant`。

02–04 的英文、简中正文从 Word 的正文段落提取，保留文字、标点、空格和段落顺序，没有修正文中的原有表达。标题与署名单独呈现，文件末尾的空白段落不写入网页。03 英文原稿开头重复出现两次标题，中间为空行；网页仅在标题处显示一次，不将重复标题当作正文。三个新增稿件均无图片、表格、脚注或正文强调格式。

| 文章 | 英文正文段落 | 简中／繁中正文段落 | 日文／法文正文段落 |
| --- | --- | --- | --- |
| 02 | 17 | 17 | 17 |
| 03 | 28 | 28 | 28 |
| 04 | 26 | 24 | 26 |

繁中从简中作字形转换，保留对应内容与分段。日法译文遵循作者确定的原则：意思参考英文，意境参考中文；逐段对应英文，不概括、省略或补入中文独有内容。02–04 中人物、曼陀林、海、表象／真实、能指链条的反复意象保持连贯。04 日文使用「シニフィアン」、法文使用 « signifiant »。

01 的正文及已有译文此次未修改。01 的中文曾有一处经作者授权的含义调整，将“一人觉得有艺术性就不能否认它是艺术”改为与英文一致的“至少拥有一位欣赏者”；原始 Word 一直保留原样。

## 当前排版约定

- 标题缩小居中，细线位于标题上方；署名只保留名字：启航／啟航／啓航／Qihang。
- 普通正文段落两端对齐。简繁中文首行缩进 `2em`，不向原文插入空格。
- 对话仍是普通段落。诗歌、明确标记的特殊段落及署名居中且不缩进；新增三篇没有诗歌或特殊居中段落。
- 简中使用本机 Songti SC Light（真实 300 字重），并保留现有 Noto Serif SC 等备用字体；桌面 19px，平板／手机 18px，行高 1.85，字距 0，列宽最多 680px。其他语言继承现有字体与响应式样式。
- 新增三篇正文没有粗体；不要额外添加。既有 `em`／`strong` 标签的语义与显示遵循 `notes.css`，不在新增页面中覆盖全站样式。

## 维护与核查

1. 保留作者原稿。核对 Word 正文标题，不能只根据文件名判断文章内容。
2. 每个阅读页包含五个 `<template data-essay-language="…" data-essay-lang="…">`，模板内为 `h1` 与 `.essay-body`。`data-source-paragraph` 是原始 Word 段落的 1 起始序号；日法使用对应英文段落的序号。
3. 正文不使用 UI 的 `data-i18n`。新增目录标题加入 `assets/site.js` 的对应语言字典。
4. `notes.js` 必须在 `site.js` 前加载，模板放在两者之前。正文仍从本页模板克隆，无额外 fetch。
5. 简中增加字符时，重新生成 `assets/fonts/noto-serif-sc.css` 的所有简中文章字符并集，避免备用字体缺字；保留许可证及真实字重。当前子集已覆盖 01–06。
6. 核对五种语言全文、目录跳转、重载与跨页语言偏好；检查桌面／平板／320px 手机、Light／Dark／System 及滚动指示器。页眉、菜单、主题、About 介绍和布局不属于文章内容更新的改动范围。

语言与主题偏好仍分别使用 `qihangstudio-language` 和 `qihangstudio-theme`。`site.js` 发出 `studio:language-change`，`notes.js` 更新标题、正文及 `lang`。关闭 JavaScript 时显示启用提示；直接 HTML 预览不依赖正文网络请求，跨页偏好以 HTTP 预览／正式站点为准。

## 05／06 内容同步

05／06 已新增五语阅读页及 About 下的合集入口，排序接续 04。英文、简中按 Word 非空正文段落原样提取，保留标点、段落及源段落编号；繁中由简中转换，日法以英文含义为准、参考中文意境，逐段对应英文。两篇无额外粗体，署名英文、法文写作「Qihang」，其余语言写作「启航」。既有页面样式、缩进、对齐和主题逻辑复用，01–04 未修改。

| 文章 | 英文／日文／法文正文段落 | 简中／繁中正文段落 |
| --- | --- | --- |
| 05 | 29 | 27 |
| 06 | 8 | 6 |

06 中文原稿文件名仍为 `Though the Past Leaves a Trail, the Future Wears a Veil CN.docx`，已按正文标题核实为《吾之落笔在何方？》，原稿不改动。公开目录中旧的空目录 `05 Then, Art Begins?` 已同步为新 05 名称，并建立 06 对应空目录；Word 原稿继续只保存在被 Git 忽略的 private 目录，不复制到公开站点。

检查：两篇中英文正文逐字符比对原稿通过；五种语言在 320／768／1440px 下均无横向溢出，语言切换后标题、正文段落数量与 lang 属性对应正确。真实设备未测试。未提交、推送或部署。

06 结尾串联各篇标题的引语，五种语言统一使用斜体（`em`），保留普通段落对齐与缩进。

## 独立 Notes 页面迁移

个人札记从 About 迁至 `/notes/`，About 创作者介绍保持原样。原有六篇文章、译文、链接和 accordion 直接搬移；所有现有 HTML 页的导航仅增加 Notes（Solutions / Gallery / Notes / About）。原阅读页返回链接保留原样，共享脚本兼容旧的 About `#personal-notes` 锚点并跳转到 `/notes/`。

新增 `assets/notes-landing.css` 与 `assets/notes-landing.js`，布局与页面标题逻辑仅用于独立 Notes 页。复用 `about.js` 原有折叠交互；不新增主题或语言状态。首卡已连接交互体验，只有进入体验时才要求访客身份；后三张不可用卡片无链接、无交互暗示；四卡均使用 `previews/` 中为此页面生成的几何抽象图，分别为几何湖面、折叠山体、悬浮体块、层叠波纹，后三张保持 Coming Soon。没有找到 LALM.pptx 或实际演示地址，因此没有创建演示页。已收到并按 1672×941px 参考图检查，收紧卡片高度和分隔线间距、扩展内容宽度并调整标题比例。导航保留真实站点版本；经作者授权，四卡改用独立生成的深色几何预览，不再引用 Gallery 图片；未开放卡片不显示可点击箭头。

验证：五语 × 320、375、390、430、768、820、1024、1280、1440、1920px 均无水平溢出；桌面四卡、平板双列、手机单列。六篇文章入口、折叠展开／收起、主题重载持久化和旧锚点重定向通过。About 介绍 HTML 比较完全一致，其他页面除导航链接外 HTML 完全一致。未提交、推送或部署。

交互体验与服务端账户／反馈功能见项目根目录 `backend/README.md`；使用 Wrangler 本地开发服务测试，普通静态预览不提供会话或数据库功能。
