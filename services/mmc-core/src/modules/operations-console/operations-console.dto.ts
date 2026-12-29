import { IsDateString, IsOptional } from 'class-validator';

export class OperationsOverviewQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
