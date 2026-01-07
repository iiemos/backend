import { PrismaClient } from '@prisma/client';
import * as otp from 'otplib';
import * as dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

const prisma = new PrismaClient();

async function get2FACode() {
  try {
    // 查询管理员用户
    const admin = await prisma.admin.findUnique({
      where: { username: 'admin' },
      select: { twoFactorSecret: true },
    });

    if (!admin) {
      console.log('管理员用户不存在');
      return;
    }

    if (!admin.twoFactorSecret) {
      console.log('管理员未设置 2FA');
      return;
    }

    // 初始化 OTP 配置
    otp.authenticator.options = {
      step: 30,
      window: 1,
    };

    // 生成当前验证码
    const currentCode = otp.authenticator.generate(admin.twoFactorSecret);
    console.log(`当前 Google Authenticator 2FA 验证码: ${currentCode}`);
    console.log(`有效期: 30秒`);
    console.log(`2FA 密钥: ${admin.twoFactorSecret}`);

  } catch (error) {
    console.error('获取 2FA 验证码失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

get2FACode();
