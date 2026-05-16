import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { TracesController } from './traces.controller';
import { TracesService } from './traces.service';

@Module({
  imports: [PrismaModule],
  controllers: [TracesController],
  providers: [TracesService],
})
export class TracesModule {}
