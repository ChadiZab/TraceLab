import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, WorkspaceRole } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: { workspace: true },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((membership) => ({
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      role: membership.role,
      createdAt: membership.workspace.createdAt,
    }));
  }

  async create(userId: string, dto: CreateWorkspaceDto) {
    const baseSlug = this.slugify(dto.name);
    const slug = await this.nextAvailableSlug(baseSlug);

    try {
      const workspace = await this.prisma.workspace.create({
        data: {
          name: dto.name.trim(),
          slug,
          members: {
            create: {
              userId,
              role: WorkspaceRole.OWNER,
            },
          },
        },
      });

      return {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        role: WorkspaceRole.OWNER,
        createdAt: workspace.createdAt,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A workspace with this slug already exists.');
      }

      throw error;
    }
  }

  async delete(userId: string, workspaceId: string) {
    const membership = await this.findMembership(userId, workspaceId);

    if (!membership) {
      throw new NotFoundException('Workspace not found.');
    }

    if (membership.role !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only workspace owners can delete workspaces.');
    }

    await this.prisma.workspace.delete({
      where: { id: workspaceId },
    });

    return { id: workspaceId };
  }

  private async requireMembership(userId: string, workspaceId: string) {
    const membership = await this.findMembership(userId, workspaceId);

    if (!membership) {
      throw new NotFoundException('Workspace not found.');
    }

    return membership;
  }

  private async requireOwner(userId: string, workspaceId: string) {
    const membership = await this.requireMembership(userId, workspaceId);

    if (membership.role !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only workspace owners can make this change.');
    }

    return membership;
  }

  private findMembership(userId: string, workspaceId: string) {
    return this.prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId, workspaceId } },
    });
  }

  private async nextAvailableSlug(baseSlug: string) {
    const slug = baseSlug || 'workspace';
    let candidate = slug;
    let suffix = 1;

    while (await this.prisma.workspace.findUnique({ where: { slug: candidate } })) {
      suffix += 1;
      candidate = `${slug}-${suffix}`;
    }

    return candidate;
  }

  private slugify(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}
