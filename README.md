# 社区管理系统后端

## 技术栈

- NestJS
- Prisma
- MySQL 8+
- JWT认证
- Google Authenticator (2FA)
- Ethers.js (钱包签名验证)

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env` 并配置：

```bash
cp .env.example .env
```

编辑 `.env` 文件，配置数据库连接等信息。

### 3. 初始化数据库

```bash
# 生成Prisma Client
npm run prisma:generate

# 运行数据库迁移
npm run prisma:migrate
```

### 4. 启动开发服务器

```bash
npm run start:dev
```

服务器将在 http://localhost:3000 启动

## API文档

### 认证接口

- `POST /auth/admin/login` - 管理员登录
- `POST /auth/admin/2fa` - 管理员2FA验证
- `POST /auth/dao/nonce` - 获取DAO登录nonce
- `POST /auth/dao/login` - DAO钱包签名登录

### 管理端接口

- `GET /admin/dashboard` - 获取Dashboard数据
- `GET /admin/community` - 获取社区列表
- `POST /admin/community` - 创建社区
- `PATCH /admin/community/:id` - 更新社区
- `GET /admin/subsidy` - 获取餐补申请列表
- `POST /admin/subsidy/audit` - 审核餐补申请（需要2FA）

### 社区端接口

- `GET /dao/profile` - 获取社区信息
- `GET /dao/subsidy` - 获取餐补申请列表
- `POST /dao/subsidy` - 提交餐补申请
- `PUT /dao/subsidy/:id` - 更新餐补申请

### 文件上传

- `POST /upload` - 上传图片

## 数据库初始化

首次运行需要创建管理员账号，可以通过Prisma Studio或直接SQL：

```sql
INSERT INTO Admin (username, password, createdAt, updatedAt) 
VALUES ('admin', '$2b$10$...', NOW(), NOW());
```

密码需要使用bcrypt加密。

## 注意事项

1. 生产环境请修改JWT_SECRET
2. 文件上传建议使用OSS/S3等云存储
3. 2FA密钥需要管理员手动设置
4. 所有敏感操作都需要2FA验证

