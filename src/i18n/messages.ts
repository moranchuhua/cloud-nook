export type Locale = 'zh-cn' | 'en';

const english = {
  首页: 'Home',
  关于: 'About',
  作品: 'Work',
  文章: 'Journal',
  小筑: 'Home',
  主导航: 'Main navigation',
  跳到主要内容: 'Skip to main content',
  切换昼夜主题: 'Switch between day and night',
  切换主题: 'Switch theme',
  切换到白昼主题: 'Switch to day theme',
  切换到夜间主题: 'Switch to night theme',
  '愿每一份微小的热爱，都有自己的栖息地。': 'May every little passion find a place to call home.',
  '社交小窗 · 等待主人填入链接': 'Social links · waiting to be filled in',
  '用代码写诗，用热爱发光': 'Poetry in code, a little light in everything we love',
  本站个人资料与内容均为可替换的创作示例:
    'Profiles and content on this site are editable creative examples.',
  欢迎来云间小筑坐坐: 'Welcome to Cloud Nook. Stay a little above the clouds.',
  '把日常，': 'Make every day',
  过成: 'a ',
  小小的冒险: 'little adventure',
  '你好，我是': "Hi, I'm",
  '在代码与画笔之间，收集生活的闪光。': 'Collecting little sparks of life through code and art.',
  '这里是我的创作角落，也是与你相遇的地方。':
    'A corner for making things, and a place to meet you.',
  探索我的作品: 'Explore my work',
  认识一下我: 'Get to know me',
  '保持好奇，慢慢生长': 'Stay curious. Grow at your own pace.',
  '往下翻，还有好多小事想分享': 'Scroll down for more little things to share',
  小筑近况: 'Recently',
  '灵感，悄悄落地': 'Ideas taking shape',
  '把脑海里的奇思妙想，变成看得见的模样。': 'Turning small daydreams into things you can see.',
  所有作品: 'All work',
  寄给日常的: 'Little letters',
  一封封信: 'to everyday life',
  '一点灵感，一些碎碎念。': 'A few ideas, a few passing thoughts.',
  '记录认真生活的证据。': 'Small traces of a life lived with care.',
  翻开全部手记: 'Read the journal',
  '世界很大，能在这里遇见真好。': 'A big world. A lovely place to meet.',
  '如果你也喜欢天空、故事，和那些无用却美好的事。':
    'For anyone who loves skies, stories, and small beautiful things.',
  来认识一下吧: 'Say hello',
  '认识一下这座云间小筑的主人：兴趣、创作工具与慢慢生长的故事。':
    'Meet the person behind Cloud Nook: interests, creative tools, and small steps forward.',
  '不必成为很厉害的人，先做一个会为小事开心的人。':
    'Start with finding joy in little things. The rest can wait.',
  一名好奇心收藏家: 'A collector of curiosities',
  '身份：小筑临时居民': 'Role: temporary cloud resident',
  '所在地：一朵还没命名的云': 'Location: a cloud without a name',
  '状态：正在慢慢生长': 'Status: growing, slowly',
  '以下为个人资料示例，可自由替换': 'An example profile, ready to make your own',
  '在平凡里，找一点不平凡。': 'A little wonder in the everyday.',
  '比起一个完美的成品，我更喜欢从零开始的瞬间：草稿纸上的第一根线、编辑器里的第一行代码，以及「如果这样做会怎样」的好奇心。这个小站，就是留给这些瞬间的地方。':
    'More than a perfect finished piece, I love the first moments: a line on a sketchpad, a line of code, and the question “what if?” This little site is a home for those beginnings.',
  最近让我开心的事: 'Things bringing me joy',
  我的创作工具箱: 'My creative toolbox',
  '⌘ 前端与交互': '⌘ Frontend & interaction',
  'Astro、TypeScript、CSS、Canvas。练习让页面既好看，也好用。':
    'Astro, TypeScript, CSS, and Canvas. Practicing pages that feel as good as they look.',
  '✎ 视觉与叙事': '✎ Visuals & storytelling',
  '矢量插画、界面排版、动画节奏。尝试为每个小作品讲好一个故事。':
    'Vector illustration, interface layouts, and animation. Finding a story for each small creation.',
  '慢慢来，也是一种抵达': 'Small steps are still steps',
  '示例创作路径，不代表真实履历': 'An example creative journey, not a real résumé',
  '第一站 · 萌芽': 'First stop · beginnings',
  从收藏天空开始: 'Start by collecting skies',
  '试着把喜欢的颜色记下来，把零散的灵感写进笔记。不急着做什么，先认真感受。':
    'Save a favorite color. Write down a passing idea. There is no rush to make something; start by noticing.',
  '第二站 · 尝试': 'Second stop · experiments',
  让灵感有一个形状: 'Give an idea a shape',
  '用小练习连接视觉与代码：一张明信片、一个互动场景、一篇写给自己的手记。':
    'Connect art and code through small exercises: a postcard, an interactive scene, a note to yourself.',
  '现在 · 出发': 'Now · onward',
  为热爱建一座小筑: 'Build a home for what you love',
  '把练习整理成这个小站，给未完成的想法留一个位置，也给偶然路过的你留一扇窗。':
    'Gather those experiments into a little site, with room for unfinished ideas and a window for anyone passing by.',
  日常手记: 'Journal',
  '创作过程、代码笔记与生活碎片，寄给日常的一封封信。':
    'Creative processes, coding notes, and small moments. Letters to everyday life.',
  日常的边角料: 'Notes from everyday life',
  '写下看过的云、遇到的问题，和不想忘记的小事。':
    'Clouds I have seen, problems I have met, and little things worth remembering.',
  '找一找标题、摘要或标签…': 'Search titles, summaries, or tags…',
  '搜索文章标题、摘要或标签': 'Search article titles, summaries, or tags',
  '还没找到这片云，换个关键词试试吧。': 'No clouds found. Try another keyword.',
  作品陈列室: 'Work gallery',
  '界面、互动与插画练习。把小小的灵感，变成可以看见的作品。':
    'Interfaces, interactions, and illustrations. Small ideas made visible.',
  灵感陈列室: 'A gallery of little ideas',
  '一些认真做过的小东西。关于想象力，也关于从零开始的勇气。':
    'Small things made with care, imagination, and the courage to begin.',
  作品分类: 'Work categories',
  全部: 'All',
  正在阅读: 'Reading',
  示例文章: 'Example article',
  相邻文章: 'Adjacent articles',
  上一篇: 'Previous',
  下一篇: 'Next',
  文章目录: 'Article contents',
  这封信的目录: 'In this letter',
  '概念示例 · 非商业项目': 'Concept example · noncommercial',
  原创概念封面: ' — original concept cover',
  原创示例封面: ' — original example cover',
  '查看作品 ↗': 'View work ↗',
  回到陈列室: 'Back to the gallery',
  继续发现其他作品: 'Discover more work',
  作品目录: 'Project contents',
  创作档案: 'Behind the work',
  这朵云暂时迷路了: 'This cloud has lost its way',
  '这里没有找到你想看的页面，回云间小筑歇一会儿吧。':
    'This page could not be found. Come back to Cloud Nook for a moment.',
  小凪正在等待你回来: 'Nagi is waiting to welcome you back',
  '咦，这朵云飘到哪里去了？': 'Where did this cloud drift off to?',
  '你寻找的页面可能已经搬家，或还没来得及写好。先回小筑坐坐吧。':
    'This page may have moved, or its story is still unwritten. Come back home for a while.',
  返回首页: 'Back home',
  '原创插画：云间小筑的窗边，书桌、绿植与一只白猫':
    'Original illustration: a desk, plants, and a white cat by a window above the clouds',
  空想放送局: 'Daydream Radio',
  和窗边的小云猫说话: 'Talk to the little cloud cat',
  戳戳窗边的小猫: 'Say hello to the cat',
  '今天的云很软，要一起发会儿呆吗？': 'The clouds look soft today. Stay and daydream with me?',
  '灯还亮着呢。今晚也给你的灵感留一扇窗。':
    'The light is still on. Keep a window open for your ideas tonight.',
  '夜间云间小筑：月亮、星光与亮着暖灯的窗边书桌':
    'Cloud Nook at night: moonlight, stars, and a warmly lit desk by the window',
  '白昼云间小筑：晴空、远山与窗边的书桌和白猫':
    'Cloud Nook by day: clear skies, distant mountains, a desk, and a white cat',
};

type MessageKey = keyof typeof english;

export function createTranslator(locale: Locale) {
  return (message: MessageKey): string => (locale === 'en' ? english[message] : message);
}

export function browserTranslator() {
  return createTranslator(document.documentElement.lang === 'en' ? 'en' : 'zh-cn');
}

export function postCount(locale: Locale, count: number, searching = false): string {
  if (locale === 'en')
    return searching
      ? `Found ${count} ${count === 1 ? 'entry' : 'entries'}`
      : `${count} ${count === 1 ? 'entry' : 'entries'}`;
  return searching ? `找到 ${count} 篇手记` : `共 ${count} 篇手记`;
}
