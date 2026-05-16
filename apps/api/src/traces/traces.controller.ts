import { Controller, Get, MessageEvent, Param, Post, Sse, UseGuards } from '@nestjs/common';
import { map, merge, Observable, of } from 'rxjs';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { TracesService } from './traces.service';

@UseGuards(JwtAuthGuard)
@Controller('traces')
export class TracesController {
  constructor(private readonly tracesService: TracesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.tracesService.list(user.sub);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.tracesService.stats(user.sub);
  }

  @Sse('stream')
  stream(@CurrentUser() user: AuthenticatedUser): Observable<MessageEvent> {
    return merge(
      of<MessageEvent>({ type: 'connected', data: { status: 'connected' } }),
      this.tracesService.stream(user.sub).pipe(map((trace): MessageEvent => ({ type: 'trace', data: trace }))),
    );
  }

  @Get(':traceId')
  get(@CurrentUser() user: AuthenticatedUser, @Param('traceId') traceId: string) {
    return this.tracesService.get(user.sub, traceId);
  }

  @Post('demo/success')
  demoSuccess(@CurrentUser() user: AuthenticatedUser) {
    return this.tracesService.generateSuccessTrace(user.sub);
  }

  @Post('demo/error')
  demoError(@CurrentUser() user: AuthenticatedUser) {
    return this.tracesService.generateErrorTrace(user.sub);
  }
}
