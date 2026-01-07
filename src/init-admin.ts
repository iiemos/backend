import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

const prisma = new PrismaClient();

async function initAdmin() {
  try {
    console.log('开始初始化管理员账号...');
    
    // 检查是否已有管理员账号
    const existingAdmin = await prisma.admin.findFirst();
    if (existingAdmin) {
      console.log('管理员账号已存在，跳过初始化');
      return;
    }
    
    // 创建默认管理员账号
    const password = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123456';
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const admin = await prisma.admin.create({
      data: {
        username: 'admin',
        password: hashedPassword,
      },
    });
    
    console.log('管理员账号创建成功！');
    console.log('用户名:', admin.username);
    console.log('密码:', password);
    console.log('请登录后立即设置2FA并修改密码');
    
  } catch (error) {
    console.error('初始化管理员账号失败:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

initAdmin();
