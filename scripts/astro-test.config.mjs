import config from '../astro.config.mjs';

// 仅测试使用：显式覆盖域名，使本地 .env 和真实发布域名不会影响测试矩阵。
export default { ...config, site: process.env.SITE_TEST_EXPECT_SITE || undefined };
