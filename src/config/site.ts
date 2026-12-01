export const profile = {
  nickname: '小凪',
  romanName: 'NAGI',
  siteName: '云间小筑',
  description: '记录建站、网页动画和日常，也收录界面设计、互动实验与插画。',
  bio: '你好，我是小凪。喜欢把脑海里的小小宇宙，变成可以触碰的作品。这里收藏着我的创作练习、灵感碎片，还有一些平凡但闪闪发光的日常。',
  note: '正在收集傍晚的云，和一些还没成形的灵感。下一站，想做一个会下雨的小房间。',
  // 填入真实链接后才会显示。不要填入示例账号。
  socials: [] as { label: string; url: string }[],
  interests: ['动画与分镜', '创意编程', '天空观察', '独立音乐', '生活速写'],
};
export const effects = {
  // 总开关仍尊重系统的“减少动画”偏好，不能强制覆盖用户选择。
  enabled: true,
  // 首页窗景和站点背景分别限制粒子数，阅读页再减半。
  particles: { scene: 18, site: 8 },
  mobileParticles: { scene: 6, site: 2 },
  // 视差位移以像素为单位；卡片倾斜以角度为单位。
  parallax: 10,
  tilt: 3,
};

export const daylight = { startHour: 7, endHour: 19 };
