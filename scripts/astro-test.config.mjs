import config from '../astro.config.mjs';

// 仅测试使用：显式覆盖部署地址，使本地配置不会影响测试矩阵。
export default {
  ...config,
  base: process.env.SITE_TEST_EXPECT_BASE || '',
  site: process.env.SITE_TEST_EXPECT_SITE || undefined,
};
