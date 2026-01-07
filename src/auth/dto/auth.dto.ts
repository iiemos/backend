import { IsString, IsNotEmpty, Length } from 'class-validator';

export class AdminLoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}

export class Admin2FADto {
  @IsString()
  @IsNotEmpty()
  tempToken: string;

  @IsString()
  @Length(6, 6)
  code: string;
}

export class DaoNonceDto {
  @IsString()
  @IsNotEmpty()
  address: string;
}

export class DaoLoginDto {
  @IsString()
  @IsNotEmpty()
  address: string;

  @IsString()
  @IsNotEmpty()
  nonce: string;

  @IsString()
  @IsNotEmpty()
  signature: string;
}

