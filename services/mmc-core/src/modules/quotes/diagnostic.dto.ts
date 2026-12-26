import { IsString, MinLength } from 'class-validator';

export class CreateDiagnosticDto {
  @IsString() @MinLength(1) summary!: string;
  @IsString() @MinLength(1) findings!: string;
  @IsString() @MinLength(1) recommendedAction!: string;
}
