import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuthModule } from './auth/auth.module';
import { HealthController } from './common/health.controller';
import { RootController } from './common/root.controller';
import { validateConfig } from './config/validate-config';
import { PrismaModule } from './prisma/prisma.module';
import { TracesModule } from './traces/traces.module';
import { UsersModule } from './users/users.module';
import { WorkspacesModule } from './workspaces/workspaces.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateConfig,
    }),
    PrismaModule,
    UsersModule,
    AuthModule,
    WorkspacesModule,
    TracesModule,
  ],
  controllers: [RootController, HealthController],
})
export class AppModule {}
