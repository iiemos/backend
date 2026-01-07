import { Controller, Post, Body, Get, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { AdminLoginDto, Admin2FADto, DaoLoginDto, DaoNonceDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('admin/login')
  async adminLogin(@Body() loginDto: AdminLoginDto, @Req() req: Request) {
    return this.authService.adminLogin(loginDto, req.ip);
  }

  @Post('admin/2fa')
  async admin2FA(@Body() dto: Admin2FADto) {
    return this.authService.admin2FA(dto);
  }

  @Post('dao/nonce')
  async generateNonce(@Body() dto: DaoNonceDto) {
    return this.authService.generateNonce(dto);
  }

  @Post('dao/login')
  async daoLogin(@Body() loginDto: DaoLoginDto, @Req() req: Request) {
    return this.authService.daoLogin(loginDto, req.ip);
  }

  @Get('test')
  @UseGuards(JwtAuthGuard)
  test(@Req() req: Request) {
    return { message: 'Auth test successful', user: req.user };
  }
}

