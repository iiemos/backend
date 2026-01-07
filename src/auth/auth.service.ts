import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as otp from 'otplib';
import { ethers } from 'ethers';
import { PrismaService } from '../prisma/prisma.service';
import { AdminLoginDto, Admin2FADto, DaoLoginDto, DaoNonceDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {
    // 初始化OTP
    otp.authenticator.options = {
      step: 30,
      window: 1,
    };
  }

  // 管理员登录（第一步：验证账号密码）
  async adminLogin(loginDto: AdminLoginDto, ip?: string) {
    const admin = await this.prisma.admin.findUnique({
      where: { username: loginDto.username },
    });

    if (!admin) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    const isPasswordValid = await bcrypt.compare(loginDto.password, admin.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // 更新最后登录IP
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { lastLoginIp: ip },
    });

    // 记录登录日志
    await this.prisma.auditLog.create({
      data: {
        adminId: admin.id,
        action: 'LOGIN',
        ip,
        details: JSON.stringify({ username: admin.username }),
      },
    });

    // 如果已设置2FA，返回临时token用于下一步验证
    if (admin.twoFactorSecret) {
      const tempToken = this.jwtService.sign(
        { sub: admin.id, type: 'temp', step: '2fa' },
        { expiresIn: '5m' },
      );
      return { tempToken, requires2FA: true };
    }

    // 如果没有设置2FA，直接返回token
    return this.generateAdminTokens(admin.id, admin.username);
  }

  // 管理员2FA验证
  async admin2FA(dto: Admin2FADto) {
    try {
      const payload = this.jwtService.verify(dto.tempToken);
      if (payload.type !== 'temp' || payload.step !== '2fa') {
        throw new UnauthorizedException('无效的临时token');
      }

      const admin = await this.prisma.admin.findUnique({
        where: { id: payload.sub },
      });

      if (!admin || !admin.twoFactorSecret) {
        throw new UnauthorizedException('管理员未设置2FA');
      }

      const isValid = otp.authenticator.check(dto.code, admin.twoFactorSecret);
      if (!isValid) {
        throw new UnauthorizedException('验证码错误');
      }

      return this.generateAdminTokens(admin.id, admin.username);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('验证失败');
    }
  }

  // 生成管理员token
  private generateAdminTokens(adminId: number, username: string) {
    const payload = { sub: adminId, username, type: 'admin' };
    
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(
      payload,
      {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN') || '7d',
      },
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.get('JWT_EXPIRES_IN') || '2h',
    };
  }

  // 生成DAO登录nonce
  async generateNonce(dto: DaoNonceDto) {
    const community = await this.prisma.community.findUnique({
      where: { evmAddress: dto.address.toLowerCase() },
    });

    if (!community) {
      throw new BadRequestException('该地址未注册为社区');
    }

    if (!community.status) {
      throw new BadRequestException('该社区已被禁用');
    }

    // 生成8位随机nonce
    const nonce = Math.random().toString(36).substring(2, 10);
    const timestamp = BigInt(Date.now());

    // 保存nonce
    await this.prisma.signatureNonce.create({
      data: {
        address: dto.address.toLowerCase(),
        nonce,
        timestamp,
      },
    });

    // 生成签名内容
    const message = `社区登录签名\n地址：${dto.address}\n时间戳：${timestamp}\n随机数：${nonce}\n有效期：7天`;

    return { nonce, timestamp: timestamp.toString(), message };
  }

  // DAO钱包签名登录
  async daoLogin(dto: DaoLoginDto, ip?: string) {
    // 查找nonce记录
    const nonceRecord = await this.prisma.signatureNonce.findUnique({
      where: { nonce: dto.nonce },
    });

    if (!nonceRecord) {
      throw new BadRequestException('无效的nonce');
    }

    if (nonceRecord.used) {
      throw new BadRequestException('nonce已被使用');
    }

    // 检查时间戳（5分钟有效期）
    const now = BigInt(Date.now());
    const fiveMinutes = BigInt(5 * 60 * 1000);
    if (now - nonceRecord.timestamp > fiveMinutes) {
      throw new BadRequestException('签名已过期');
    }

    // 验证地址匹配
    if (nonceRecord.address.toLowerCase() !== dto.address.toLowerCase()) {
      throw new BadRequestException('地址不匹配');
    }

    // 验证签名
    const message = `社区登录签名\n地址：${dto.address}\n时间戳：${nonceRecord.timestamp}\n随机数：${dto.nonce}\n有效期：7天`;
    
    try {
      const recoveredAddress = ethers.verifyMessage(message, dto.signature);
      if (recoveredAddress.toLowerCase() !== dto.address.toLowerCase()) {
        throw new BadRequestException('签名验证失败');
      }
    } catch (error) {
      throw new BadRequestException('签名验证失败');
    }

    // 标记nonce为已使用
    await this.prisma.signatureNonce.update({
      where: { id: nonceRecord.id },
      data: { used: true },
    });

    // 查找社区
    const community = await this.prisma.community.findUnique({
      where: { evmAddress: dto.address.toLowerCase() },
    });

    if (!community) {
      throw new BadRequestException('社区不存在');
    }

    // 生成token
    const payload = { sub: community.id, address: community.evmAddress, type: 'dao' };
    const accessToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // 记录登录日志
    await this.prisma.auditLog.create({
      data: {
        action: 'DAO_LOGIN',
        ip,
        details: JSON.stringify({ address: dto.address, communityId: community.id }),
      },
    });

    return {
      accessToken,
      expiresIn: '7d',
      community: {
        id: community.id,
        name: community.name,
        address: community.evmAddress,
      },
    };
  }

  // 验证2FA token（用于敏感操作）
  async verify2FA(adminId: number, code: string): Promise<boolean> {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin || !admin.twoFactorSecret) {
      return false;
    }

    return otp.authenticator.check(code, admin.twoFactorSecret);
  }
}

