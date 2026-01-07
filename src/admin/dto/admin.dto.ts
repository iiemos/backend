import { IsString, IsNotEmpty, IsOptional, IsInt, IsArray, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class CreateCommunityDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  evmAddress: string;

  @IsString()
  @IsOptional()
  memo?: string;
}

export class UpdateCommunityDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsBoolean()
  @IsOptional()
  status?: boolean;

  @IsString()
  @IsOptional()
  memo?: string;
}

export class AuditSubsidyDto {
  @IsArray()
  @IsInt({ each: true })
  ids: number[];

  @IsInt()
  @Min(1)
  @Max(2)
  status: number; // 1=通过, 2=拒绝

  @IsString()
  @IsOptional()
  rejectReason?: string;

  @IsString()
  @IsNotEmpty()
  twoFactorToken: string; // 2FA验证码
}

// 发放餐补DTO
export class DisburseSubsidyDto {
  @IsArray()
  @IsInt({ each: true })
  ids: number[];

  @IsString()
  @IsNotEmpty()
  twoFactorToken: string; // 2FA验证码
}

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  username?: string;

  @IsString()
  @IsNotEmpty()
  currentPassword: string; // 当前密码

  @IsString()
  @IsOptional()
  password?: string; // 新密码（可选）

  @IsString()
  @IsNotEmpty()
  twoFactorToken: string; // 2FA验证码
}

// 启用2FA DTO
export class Enable2FADto {
  @IsString()
  @IsNotEmpty()
  secret: string; // 2FA密钥

  @IsString()
  @IsNotEmpty()
  code: string; // 2FA验证码
}

// 验证2FA DTO
export class Verify2FADto {
  @IsString()
  @IsNotEmpty()
  code: string; // 2FA验证码
}

