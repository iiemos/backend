import { Injectable, NestInterceptor, ExecutionContext, CallHandler, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { REQUIRE_2FA_KEY } from '../decorators/two-factor.decorator';
import { AuthService } from '../auth.service';

@Injectable()
export class TwoFactorInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private authService: AuthService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const require2FA = this.reflector.getAllAndOverride<boolean>(REQUIRE_2FA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (require2FA) {
      const request = context.switchToHttp().getRequest();
      const user = request.user;
      // 支持两种字段名：twoFactorToken 和 code
      const twoFactorToken = request.body?.twoFactorToken || request.body?.code;

      if (!twoFactorToken) {
        throw new BadRequestException('需要提供2FA验证码');
      }

      const isValid = await this.authService.verify2FA(user.id, twoFactorToken);
      if (!isValid) {
        throw new BadRequestException('2FA验证码错误');
      }
    }

    return next.handle();
  }
}

