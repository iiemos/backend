module.exports = {
  apps: [
    {
      name: 'community-backend',
      script: './dist/main.js',
      cwd: '/www/wwwroot/backend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
      },
      env_production: {
        NODE_ENV: 'production',
      },
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      // 服务器相关配置
      kill_timeout: 3000,
      wait_ready: true,
      listen_timeout: 3000,
    },
  ],
  // 部署配置
  deploy: {
    production: {
      user: 'root',
      host: ['52.195.9.67'],
      ref: 'origin/main',
      repo: 'git@github.com:your-repo/community-management-backend.git',
      path: '/www/wwwroot/backend',
      'post-deploy': 'pnpm install && pnpm run build && pm2 reload ecosystem.config.js --env production',
      'pre-deploy-local': 'echo "Deploying to production..."',
    },
  },
};
