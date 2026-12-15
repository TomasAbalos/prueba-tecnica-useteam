import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const DEFAULTED_ENV_KEYS = [
  'NODE_ENV',
  'PORT',
  'MONGODB_URI',
  'CORS_ORIGIN',
] as const;

export class EnvironmentVariables {
  @IsEnum(Environment)
  @IsOptional()
  NODE_ENV: Environment = Environment.Development;

  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  MONGODB_URI: string = 'mongodb://localhost:27017/incidencias';

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  CORS_ORIGIN: string = 'http://localhost:5173';

  @IsString()
  @IsOptional()
  ELEVENLABS_API_KEY?: string;

  @IsString()
  @IsOptional()
  ELEVENLABS_AGENT_ID?: string;

  @IsString()
  @IsOptional()
  ELEVENLABS_VOICE_ID?: string;
}

export function validateEnv(config: Record<string, unknown>) {
  const sanitized: Record<string, unknown> = { ...config };
  for (const key of DEFAULTED_ENV_KEYS) {
    if (typeof sanitized[key] === 'string' && sanitized[key].trim() === '') {
      delete sanitized[key];
    }
  }

  const validatedConfig = plainToInstance(EnvironmentVariables, sanitized, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n${errors.toString()}`);
  }

  return validatedConfig;
}
