import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommunityDto, UpdateCommunityDto, AuditSubsidyDto, DisburseSubsidyDto, UpdateProfileDto, Enable2FADto, Verify2FADto } from './dto/admin.dto';
import * as otp from 'otplib';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService, private config: ConfigService) {
    // 初始化OTP
    otp.authenticator.options = {
      step: 30,
      window: 1,
    };
  }

  // Dashboard数据统计
  async getDashboard() {
    const today = new Date().toISOString().split('T')[0];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const startDate = thirtyDaysAgo.toISOString().split('T')[0];

    // 今日新增业绩
    const todayStats = await this.prisma.dailyStat.findMany({
      where: { date: today },
    });
    const todayNewPerformance = todayStats.reduce(
      (sum, stat) => sum + Number(stat.newPerformance),
      0,
    );

    // 最近30天质押总金额
    const recentStats = await this.prisma.dailyStat.findMany({
      where: {
        date: { gte: startDate },
      },
    });
    const last30DaysPerformance = recentStats.reduce(
      (sum, stat) => sum + Number(stat.newPerformance),
      0,
    );

    // 当前全网质押总金额（团队业绩总和）
    const allStats = await this.prisma.dailyStat.findMany();
    const totalPerformance = allStats.reduce(
      (sum, stat) => sum + Number(stat.teamPerformance),
      0,
    );

    return {
      totalPerformance,
      todayNewPerformance,
      last30DaysPerformance,
      todayNewAmount: todayNewPerformance,
    };
  }

  // 获取社区列表
  async getCommunities(page = 1, pageSize = 10, search?: string) {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { evmAddress: { contains: search } },
      ];
    }

    const [communities, total] = await Promise.all([
      this.prisma.community.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.community.count({ where }),
    ]);

    return {
      data: communities,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // 创建社区
  async createCommunity(dto: CreateCommunityDto) {
    const existing = await this.prisma.community.findFirst({
      where: {
        OR: [
          { name: dto.name },
          { evmAddress: dto.evmAddress.toLowerCase() },
        ],
      },
    });

    if (existing) {
      throw new BadRequestException('社区名称或地址已存在');
    }

    return this.prisma.community.create({
      data: {
        name: dto.name,
        evmAddress: dto.evmAddress.toLowerCase(),
        memo: dto.memo,
      },
    });
  }

  // 更新社区
  async updateCommunity(id: number, dto: UpdateCommunityDto) {
    const community = await this.prisma.community.findUnique({
      where: { id },
    });

    if (!community) {
      throw new NotFoundException('社区不存在');
    }

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.memo !== undefined) updateData.memo = dto.memo;

    return this.prisma.community.update({
      where: { id },
      data: updateData,
    });
  }

  // 获取餐补申请列表
  async getSubsidyApplications(page = 1, pageSize = 10, status?: number, date?: string, communityId?: number) {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (status !== undefined) {
      where.status = status;
    }
    if (date) {
      where.applyDate = date;
    }
    if (communityId) {
      where.communityId = communityId;
    }

    const [applications, total] = await Promise.all([
      this.prisma.subsidyApplication.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          community: {
            select: {
              id: true,
              name: true,
              evmAddress: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.subsidyApplication.count({ where }),
    ]);

    // 获取每个社区的今日业绩数据
    const applicationsWithPerformance = await Promise.all(
      applications.map(async (app) => {
        const dailyStat = await this.prisma.dailyStat.findUnique({
          where: {
            communityId_date: {
              communityId: app.communityId,
              date: app.applyDate,
            },
          },
        });

        return {
          ...app,
          performance: dailyStat ? {
            newPerformance: Number(dailyStat.newPerformance),
            teamPerformance: Number(dailyStat.teamPerformance),
            directCount: dailyStat.directCount,
          } : null,
        };
      }),
    );

    return {
      data: applicationsWithPerformance,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // 审核餐补申请
  async auditSubsidy(dto: AuditSubsidyDto, adminId: number, adminUsername: string) {
    const applications = await this.prisma.subsidyApplication.findMany({
      where: { id: { in: dto.ids } },
    });

    if (applications.length !== dto.ids.length) {
      throw new NotFoundException('部分申请不存在');
    }

    // 批量更新
    await this.prisma.subsidyApplication.updateMany({
      where: { id: { in: dto.ids } },
      data: {
        status: dto.status,
        auditTime: new Date(),
        auditBy: adminUsername,
        rejectReason: dto.status === 2 ? dto.rejectReason : null,
      },
    });

    // 记录日志
    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: dto.status === 1 ? 'AUDIT_APPROVE' : 'AUDIT_REJECT',
        details: JSON.stringify({
          applicationIds: dto.ids,
          status: dto.status,
          count: dto.ids.length,
        }),
      },
    });

    return { success: true, count: dto.ids.length };
  }

  // 发放餐补
  async disburseSubsidy(dto: DisburseSubsidyDto, adminId: number, adminUsername: string) {
    const applications = await this.prisma.subsidyApplication.findMany({
      where: { id: { in: dto.ids } },
    });

    if (applications.length !== dto.ids.length) {
      throw new NotFoundException('部分申请不存在');
    }

    // 检查所有申请是否都已通过审核
    const invalidApplications = applications.filter(app => app.status !== 1);
    if (invalidApplications.length > 0) {
      throw new BadRequestException('只有审核通过的申请才能发放');
    }

    // 批量更新为已发放状态
    await this.prisma.subsidyApplication.updateMany({
      where: { id: { in: dto.ids } },
      data: {
        status: 3, // 3=已发放
        disburseTime: new Date(),
        disburseBy: adminUsername,
      },
    });

    // 记录日志
    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: 'DISBURSE_SUBSIDY',
        details: JSON.stringify({
          applicationIds: dto.ids,
          count: dto.ids.length,
        }),
      },
    });

    return { success: true, count: dto.ids.length };
  }

  // 更新管理员信息
  async updateProfile(adminId: number, dto: UpdateProfileDto) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('管理员不存在');
    }

    // 验证当前密码
    const bcrypt = require('bcrypt');
    const isPasswordValid = await bcrypt.compare(dto.currentPassword, admin.password);
    if (!isPasswordValid) {
      throw new BadRequestException('当前密码错误');
    }

    const updateData: any = {};

    if (dto.password) {
      updateData.password = await bcrypt.hash(dto.password, 10);
    }

    if (dto.username) {
      const existing = await this.prisma.admin.findFirst({
        where: { username: dto.username, id: { not: adminId } },
      });
      if (existing) {
        throw new BadRequestException('用户名已存在');
      }
      updateData.username = dto.username;
    }

    // 只有当有更新字段时才执行更新
    if (Object.keys(updateData).length > 0) {
      await this.prisma.admin.update({
        where: { id: adminId },
        data: updateData,
      });

      // 记录日志
      await this.prisma.auditLog.create({
        data: {
          adminId,
          action: 'UPDATE_PROFILE',
          details: JSON.stringify({ updatedFields: Object.keys(updateData) }),
        },
      });
    }

    return { success: true };
  }

  // 生成2FA密钥（用于设置Google Authenticator）
  async generate2FASecret(adminId: number) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('管理员不存在');
    }

    // 生成2FA密钥
    const secret = otp.authenticator.generateSecret();
    const appName = this.config.get('TWO_FACTOR_APP_NAME') || 'Community-Management';
    const issuer = appName;
    const username = admin.username;

    // 生成OTP URL（用于生成二维码）
    const otpUrl = otp.authenticator.keyuri(username, issuer, secret);

    return { secret, otpUrl, username, issuer };
  }

  // 启用2FA（验证并保存密钥）
  async enable2FA(adminId: number, dto: Enable2FADto) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('管理员不存在');
    }

    // 验证2FA代码
    const isValid = otp.authenticator.check(dto.code, dto.secret);
    if (!isValid) {
      throw new BadRequestException('验证码错误');
    }

    // 保存密钥
    await this.prisma.admin.update({
      where: { id: adminId },
      data: {
        twoFactorSecret: dto.secret,
      },
    });

    // 记录日志
    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: 'ENABLE_2FA',
        details: JSON.stringify({ adminId }),
      },
    });

    return { success: true, message: '2FA已成功启用' };
  }

  // 禁用2FA
  async disable2FA(adminId: number, dto: Verify2FADto) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin || !admin.twoFactorSecret) {
      throw new BadRequestException('2FA未启用');
    }

    // 验证2FA代码
    const isValid = otp.authenticator.check(dto.code, admin.twoFactorSecret);
    if (!isValid) {
      throw new BadRequestException('验证码错误');
    }

    // 删除密钥
    await this.prisma.admin.update({
      where: { id: adminId },
      data: {
        twoFactorSecret: null,
      },
    });

    // 记录日志
    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: 'DISABLE_2FA',
        details: JSON.stringify({ adminId }),
      },
    });

    return { success: true, message: '2FA已成功禁用' };
  }

  // 获取管理员2FA状态
  async get2FAStatus(adminId: number) {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
      select: { twoFactorSecret: true },
    });

    if (!admin) {
      throw new NotFoundException('管理员不存在');
    }

    return {
      has2FA: !!admin.twoFactorSecret,
    };
  }

  // 获取管理员操作日志
  async getAuditLogs(adminId: number, page = 1, pageSize = 10) {
    const skip = (page - 1) * pageSize;

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { adminId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where: { adminId } }),
    ]);

    return {
      data: logs,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }
}

