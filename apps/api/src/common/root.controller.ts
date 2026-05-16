import { Controller, Get } from '@nestjs/common';

@Controller()
export class RootController {
  @Get()
  index() {
    return {
      service: 'tracelab-api',
      status: 'ok',
      routes: {
        health: '/api/health',
        register: '/api/auth/register',
        login: '/api/auth/login',
        workspaces: '/api/workspaces',
        traces: '/api/traces',
        traceStream: '/api/traces/stream',
      },
    };
  }
}
