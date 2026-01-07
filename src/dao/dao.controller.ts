import { Controller, Get, Post, Put, Body, Query, UseGuards, Req, Param } from '@nestjs/common';
import { Request } from 'express';
import { DaoService } from './dao.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DaoGuard } from '../auth/guards/dao.guard';
import { CreateSubsidyDto } from './dto/dao.dto';

@Controller('dao')
@UseGuards(JwtAuthGuard, DaoGuard)
export class DaoController {
  constructor(private readonly daoService: DaoService) {}

  @Get('profile')
  async getProfile(@Req() req: Request) {
    const user = req.user as any;
    return this.daoService.getProfile(user.id);
  }

  @Get('subsidy')
  async getSubsidyApplications(
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: string,
  ) {
    const user = req.user as any;
    return this.daoService.getSubsidyApplications(
      user.id,
      page ? parseInt(page) : 1,
      pageSize ? parseInt(pageSize) : 10,
      status ? parseInt(status) : undefined,
    );
  }

  @Post('subsidy')
  async createSubsidyApplication(@Body() dto: CreateSubsidyDto, @Req() req: Request) {
    const user = req.user as any;
    return this.daoService.createSubsidyApplication(user.id, dto);
  }

  @Put('subsidy/:id')
  async updateSubsidyApplication(
    @Param('id') id: string,
    @Body() dto: Partial<CreateSubsidyDto>,
    @Req() req: Request,
  ) {
    const user = req.user as any;
    return this.daoService.updateSubsidyApplication(parseInt(id), user.id, dto);
  }
}

