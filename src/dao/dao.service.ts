import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubsidyDto } from './dto/dao.dto';

@Injectable()
export class DaoService {
  constructor(private prisma: PrismaService) {}

  // 获取社区信息
  async getProfile(communityId: number) {
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
      include: {
        dailyStats: {
          orderBy: { date: 'desc' },
          take: 1,
        },
      },
    });

    if (!community) {
      throw new NotFoundException('社区不存在');
    }

    const latestStat = community.dailyStats[0];

    return {
      id: community.id,
      name: community.name,
      evmAddress: community.evmAddress,
      status: community.status,
      performance: latestStat ? {
        newPerformance: Number(latestStat.newPerformance),
        teamPerformance: Number(latestStat.teamPerformance),
        directCount: latestStat.directCount,
        date: latestStat.date,
      } : null,
    };
  }

  // 获取餐补申请列表
  async getSubsidyApplications(communityId: number, page = 1, pageSize = 10, status?: number) {
    const skip = (page - 1) * pageSize;
    const where: any = { communityId };

    if (status !== undefined) {
      where.status = status;
    }

    const [applications, total] = await Promise.all([
      this.prisma.subsidyApplication.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.subsidyApplication.count({ where }),
    ]);

    return {
      data: applications,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // 创建餐补申请
  async createSubsidyApplication(communityId: number, dto: CreateSubsidyDto) {
    // 检查单日申请次数限制（最多3次）
    const todayApplications = await this.prisma.subsidyApplication.count({
      where: {
        communityId,
        applyDate: dto.applyDate,
      },
    });

    if (todayApplications >= 3) {
      throw new BadRequestException('单日最多申请3次');
    }

    // 检查是否有待审核的申请
    const pendingApplication = await this.prisma.subsidyApplication.findFirst({
      where: {
        communityId,
        applyDate: dto.applyDate,
        status: 0, // 待审核
      },
    });

    if (pendingApplication) {
      throw new BadRequestException('该日期已有待审核的申请，请先处理或等待审核完成');
    }

    // 验证图片数量
    if (!Array.isArray(dto.images) || dto.images.length === 0 || dto.images.length > 3) {
      throw new BadRequestException('请上传1-3张图片');
    }

    // 验证描述长度
    if (dto.description && dto.description.length > 500) {
      throw new BadRequestException('描述不能超过500字');
    }

    return this.prisma.subsidyApplication.create({
      data: {
        communityId,
        applyDate: dto.applyDate,
        amount: dto.amount,
        images: dto.images,
        description: dto.description,
        status: 0, // 待审核
      },
    });
  }

  // 更新餐补申请（仅待审核状态可编辑）
  async updateSubsidyApplication(applicationId: number, communityId: number, dto: Partial<CreateSubsidyDto>) {
    const application = await this.prisma.subsidyApplication.findFirst({
      where: {
        id: applicationId,
        communityId,
      },
    });

    if (!application) {
      throw new NotFoundException('申请不存在');
    }

    if (application.status !== 0) {
      throw new BadRequestException('只有待审核状态的申请可以编辑');
    }

    const updateData: any = {};
    if (dto.amount !== undefined) updateData.amount = dto.amount;
    if (dto.images !== undefined) {
      if (!Array.isArray(dto.images) || dto.images.length === 0 || dto.images.length > 3) {
        throw new BadRequestException('请上传1-3张图片');
      }
      updateData.images = dto.images;
    }
    if (dto.description !== undefined) {
      if (dto.description.length > 500) {
        throw new BadRequestException('描述不能超过500字');
      }
      updateData.description = dto.description;
    }

    return this.prisma.subsidyApplication.update({
      where: { id: applicationId },
      data: updateData,
    });
  }
}

