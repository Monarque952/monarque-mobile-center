import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import { serviceCatalog, serviceCatalogCategories, serviceCaseTypes } from '../../platform/database/schema.js';
import { AuthorizationService } from '../security/authorization.service.js';
import type { Actor } from '../security/security.types.js';
import type { CreateServiceCatalogItemDto, UpdateServiceCatalogItemDto } from './service-catalog.dto.js';

@Injectable()
export class ServiceCatalogService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthorizationService) private readonly authorization: AuthorizationService,
  ) {}

  async listPublic() {
    const rows = await this.database.db.select().from(serviceCatalog).where(eq(serviceCatalog.active, true));
    return rows.map((row) => this.view(row));
  }

  async getPublic(id: string) {
    const row = await this.database.db.select().from(serviceCatalog).where(eq(serviceCatalog.id, id)).limit(1);
    if (!row[0] || !row[0].active) throw new NotFoundException('Service not found');
    return this.view(row[0]);
  }

  async listStaff(actor: Actor) {
    this.authorization.requireServiceCatalogAdmin(actor);
    const rows = await this.database.db.select().from(serviceCatalog);
    return rows.map((row) => this.view(row));
  }

  async create(actor: Actor, input: CreateServiceCatalogItemDto) {
    this.authorization.requireServiceCatalogAdmin(actor);
    const code = input.code.trim().toUpperCase();
    this.validateValues(input.category, input.defaultCaseType);
    const existing = await this.database.db.select({ id: serviceCatalog.id }).from(serviceCatalog).where(eq(serviceCatalog.code, code)).limit(1);
    if (existing[0]) throw new ConflictException('Service code already exists');
    try {
      const rows = await this.database.db.insert(serviceCatalog).values({
        id: randomUUID(), code, category: input.category, name: input.name.trim(), description: input.description.trim(),
        defaultCaseType: input.defaultCaseType, requiresDevice: input.requiresDevice, active: input.active ?? true,
      }).returning();
      return this.view(rows[0]!);
    } catch (error) {
      if (String(error).includes('service_catalog_code_unique')) throw new ConflictException('Service code already exists');
      throw error;
    }
  }

  async update(actor: Actor, id: string, input: UpdateServiceCatalogItemDto) {
    this.authorization.requireServiceCatalogAdmin(actor);
    const existing = await this.database.db.select().from(serviceCatalog).where(eq(serviceCatalog.id, id)).limit(1);
    if (!existing[0]) throw new NotFoundException('Service not found');
    if (input.code !== undefined) {
      const code = input.code.trim().toUpperCase();
      const duplicate = await this.database.db.select({ id: serviceCatalog.id }).from(serviceCatalog).where(eq(serviceCatalog.code, code)).limit(1);
      if (duplicate[0] && duplicate[0].id !== id) throw new ConflictException('Service code already exists');
    }
    if (input.category || input.defaultCaseType) this.validateValues(input.category ?? existing[0].category, input.defaultCaseType ?? existing[0].defaultCaseType ?? undefined);
    const rows = await this.database.db.update(serviceCatalog).set({
      ...(input.code === undefined ? {} : { code: input.code.trim().toUpperCase() }),
      ...(input.category === undefined ? {} : { category: input.category }),
      ...(input.name === undefined ? {} : { name: input.name.trim() }),
      ...(input.description === undefined ? {} : { description: input.description.trim() }),
      ...(input.defaultCaseType === undefined ? {} : { defaultCaseType: input.defaultCaseType }),
      ...(input.requiresDevice === undefined ? {} : { requiresDevice: input.requiresDevice }),
      ...(input.active === undefined ? {} : { active: input.active }),
      updatedAt: new Date(),
    }).where(eq(serviceCatalog.id, id)).returning();
    return this.view(rows[0]!);
  }

  async deactivate(actor: Actor, id: string) {
    return this.update(actor, id, { active: false });
  }

  async requireActive(id: string) {
    const rows = await this.database.db.select().from(serviceCatalog).where(eq(serviceCatalog.id, id)).limit(1);
    if (!rows[0] || !rows[0].active) throw new BadRequestException('Service is inactive or unknown');
    return rows[0];
  }

  private validateValues(category: string, defaultCaseType?: string): void {
    if (!(serviceCatalogCategories as readonly string[]).includes(category)) throw new BadRequestException('Invalid service category');
    if (defaultCaseType && !(serviceCaseTypes as readonly string[]).includes(defaultCaseType)) throw new BadRequestException('Invalid default case type');
  }

  private view(row: typeof serviceCatalog.$inferSelect) {
    return { id: row.id, code: row.code, category: row.category, name: row.name, description: row.description, defaultCaseType: row.defaultCaseType, requiresDevice: row.requiresDevice, active: row.active, createdAt: row.createdAt, updatedAt: row.updatedAt };
  }
}
