import { IsString, IsNotEmpty, IsOptional, IsArray, IsNumber, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSubsidyDto {
  @IsString()
  @IsNotEmpty()
  applyDate: string; // YYYY-MM-DD

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  amount: number;

  @IsArray()
  @IsString({ each: true })
  images: string[]; // 图片URL数组，最多3张

  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;
}

