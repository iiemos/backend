import { Controller, Get, Post, Patch, Body, Query, Param, UseGuards, Req } from '@nestjs/common';
import { Request } from 'express';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { Require2FA } from '../auth/decorators/two-factor.decorator';
import { TwoFactorInterceptor } from '../auth/interceptors/two-factor.interceptor';
import { UseInterceptors } from '@nestjs/common';
import {
  CreateCommunityDto,
  UpdateCommunityDto,
  AuditSubsidyDto,
  DisburseSubsidyDto,
  UpdateProfileDto,
  Enable2FADto,
  Verify2FADto,
} from './dto/admin.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('community')
  async getCommunities(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getCommunities(
      page ? parseInt(page) : 1,
      pageSize ? parseInt(pageSize) : 10,
      search,
    );
  }

  @Post('community')
  async createCommunity(@Body() dto: CreateCommunityDto) {
    return this.adminService.createCommunity(dto);
  }

  @Patch('community/:id')
  async updateCommunity(@Param('id') id: string, @Body() dto: UpdateCommunityDto) {
    return this.adminService.updateCommunity(parseInt(id), dto);
  }

  @Get('subsidy')
  async getSubsidyApplications(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('communityId') communityId?: string,
  ) {
    return this.adminService.getSubsidyApplications(
      page ? parseInt(page) : 1,
      pageSize ? parseInt(pageSize) : 10,
      status ? parseInt(status) : undefined,
      date,
      communityId ? parseInt(communityId) : undefined,
    );
  }

  @Post('subsidy/audit')
  @Require2FA()
  @UseInterceptors(TwoFactorInterceptor)
  async auditSubsidy(@Body() dto: AuditSubsidyDto, @Req() req: Request) {
    const user = req.user as any;
    return this.adminService.auditSubsidy(dto, user.id, user.username);
  }

  // 发放餐补
  @Post('subsidy/disburse')
  @Require2FA()
  @UseInterceptors(TwoFactorInterceptor)
  async disburseSubsidy(@Body() dto: DisburseSubsidyDto, @Req() req: Request) {
    const user = req.user as any;
    return this.adminService.disburseSubsidy(dto, user.id, user.username);
  }

  @Patch('profile')
  @Require2FA()
  @UseInterceptors(TwoFactorInterceptor)
  async updateProfile(@Body() dto: UpdateProfileDto, @Req() req: Request) {
    const user = req.user as any;
    return this.adminService.updateProfile(user.id, dto);
  }

  // 生成2FA密钥
  @Get('2fa/generate')
  async generate2FASecret(@Req() req: Request) {
    const user = req.user as any;
    return this.adminService.generate2FASecret(user.id);
  }

  // 启用2FA
  @Post('2fa/enable')
  async enable2FA(@Body() dto: Enable2FADto, @Req() req: Request) {
    const user = req.user as any;
    return this.adminService.enable2FA(user.id, dto);
  }

  // 禁用2FA
  @Post('2fa/disable')
  @Require2FA()
  @UseInterceptors(TwoFactorInterceptor)
  async disable2FA(@Body() dto: Verify2FADto, @Req() req: Request) {
    const user = req.user as any;
    return this.adminService.disable2FA(user.id, dto);
  }

  // 获取2FA状态
  @Get('2fa/status')
  async get2FAStatus(@Req() req: Request) {
    const user = req.user as any;
    return this.adminService.get2FAStatus(user.id);
  }

  // 获取操作日志
  @Get('audit-logs')
  async getAuditLogs(
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const user = req.user as any;
    return this.adminService.getAuditLogs(
      user.id,
      page ? parseInt(page) : 1,
      pageSize ? parseInt(pageSize) : 10,
    );
  }
}

