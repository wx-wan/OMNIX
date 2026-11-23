import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CustomerAccessService } from "./customer-access.service";
import {
  CreateCustomerContactDto,
  CreateCustomerDto,
  ListCustomersQuery,
  UpdateCustomerDto,
} from "./dto/customer.dto";

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CustomerAccessService,
  ) {}

  private async assertPermission(actorId: string | undefined, code: string) {
    if (actorId) await this.access.assertPermission(actorId, code);
  }

  private normalizeContact(dto: Partial<CreateCustomerContactDto>, index: number) {
    const json = (value: unknown) => (value ? (value as Prisma.InputJsonValue) : Prisma.JsonNull);
    return {
      name: dto.name?.trim() || `联系人${index + 1}`,
      nickname: dto.nickname ?? null,
      email: dto.email?.trim() || null,
      phone: dto.phone ?? null,
      mobile: dto.mobile ?? null,
      jobRank: dto.jobRank ?? null,
      position: dto.position ?? null,
      birthday: dto.birthday ? new Date(dto.birthday) : null,
      gender: dto.gender ?? null,
      socialAccounts: json(dto.socialAccounts),
      phoneNumbers: json(dto.phoneNumbers),
      avatarUrl: dto.avatarUrl ?? null,
      businessCardFront: json(dto.businessCardFront),
      businessCardBack: json(dto.businessCardBack),
      businessCardFiles: json(dto.businessCardFiles),
      contactNotes: dto.contactNotes ?? null,
      isPrimary: dto.isPrimary ?? index === 0,
    };
  }

  async create(dto: CreateCustomerDto, actorId?: string) {
    await this.assertPermission(actorId, "contacts.create");
    const global = await this.prisma.customerSetting.findUnique({ where: { key: "global" } });
    const recycleDays = global?.recycleDays ?? 30;
    const now = new Date();
    const owned = {
      ownerId: actorId ?? null,
      pool: "private",
      enteredPrivateAt: now,
      nextRecycleAt: new Date(now.getTime() + recycleDays * 86400000),
    };
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          name: dto.name,
          customerType: dto.customerType ?? null,
          source: dto.source ?? null,
          tags: dto.tags ?? [],
          level: dto.level ?? null,
          stage: dto.stage ?? null,
          industry: dto.industry ?? null,
          country: dto.country ?? null,
          province: dto.province ?? null,
          city: dto.city ?? null,
          address: dto.address ?? null,
          website: dto.website ?? null,
          phone: dto.phone ?? null,
          fax: dto.fax ?? null,
          email: dto.email?.trim() || null,
          remark: dto.remark ?? null,
          customerNo: "TEMP",
          ...owned,
        },
      });
      const customerNo = `CUS-${String(created.seq).padStart(6, "0")}`;
      await tx.customer.update({ where: { id: created.id }, data: { customerNo } });
      if (dto.contacts?.length) {
        await tx.customerContact.createMany({
          data: dto.contacts.map((c, i) => ({ ...this.normalizeContact(c, i), customerId: created.id })),
        });
      }
      if (actorId) {
        await tx.customerOwnershipHistory.create({
          data: {
            customerId: created.id, toOwnerId: actorId, fromPool: null, toPool: "private",
            operationType: "create", operatorId: actorId,
          },
        });
      }
      return tx.customer.findUniqueOrThrow({
        where: { id: created.id },
        include: { contacts: { orderBy: { createdAt: "asc" } } },
      });
    });
  }

  async list(query: ListCustomersQuery, actorId?: string) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 30;
    const archived = query.archived === "true" || query.archived === true;
    const scope = actorId
      ? await this.access.scopeWhere(actorId, query.pool === "public" ? "public" : query.pool === "private" ? "mine" : "all")
      : {};
    const where: Prisma.CustomerWhereInput = {
      ...scope,
      archived: query.archived === undefined ? false : archived,
      ...(query.q ? {
        OR: [
          { name: { contains: query.q, mode: "insensitive" } },
          { customerNo: { contains: query.q, mode: "insensitive" } },
          { email: { contains: query.q, mode: "insensitive" } },
          { country: { contains: query.q, mode: "insensitive" } },
        ],
      } : {}),
      ...(query.pool ? { pool: query.pool } : {}),
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.industry ? { industry: query.industry } : {}),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          contacts: {
            orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            select: {
              name: true,
              nickname: true,
              isPrimary: true,
              email: true,
              mobile: true,
              phone: true,
              avatarUrl: true,
              businessCardFront: true,
              businessCardBack: true,
              businessCardFiles: true,
            },
          },
          deals: { select: { id: true, amount: true } },
          _count: { select: { contacts: true, deals: true } },
        },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getOne(id: string, actorId?: string) {
    if (actorId) await this.access.assertRead(actorId, id);
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        deals: { select: { id: true, title: true, stageId: true, amount: true }, orderBy: { createdAt: "desc" } },
        quotations: { select: { id: true, number: true, amount: true }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!customer) throw new NotFoundException(`Customer ${id} not found`);
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto, actorId?: string) {
    await this.assertPermission(actorId, "contacts.edit");
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Customer ${id} not found`);
    const { archived, contacts, ...rest } = dto;
    const data: Prisma.CustomerUpdateInput = { ...rest };
    if (archived !== undefined) data.archived = archived;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.customer.update({ where: { id }, data });
      if (contacts !== undefined) {
        await tx.customerContact.deleteMany({ where: { customerId: id } });
        if (contacts.length) {
          await tx.customerContact.createMany({
            data: contacts.map((contact, index) => ({ ...this.normalizeContact(contact, index), customerId: id })),
          });
        }
      }
      return updated;
    });
  }

  async remove(id: string, actorId?: string) {
    await this.assertPermission(actorId, "contacts.delete");
    const deals = await this.prisma.deal.count({ where: { customerId: id } });
    if (deals) throw new BadRequestException("客户已关联商机，请先归档");
    await this.prisma.customer.delete({ where: { id } });
    return { id };
  }

  async addContact(customerId: string, dto: CreateCustomerContactDto, actorId?: string) {
    await this.assertPermission(actorId, "contacts.edit");
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException(`Customer ${customerId} not found`);
    return this.prisma.customerContact.create({
      data: { ...this.normalizeContact(dto, 0), customerId },
    });
  }

  async removeContact(customerId: string, contactId: string, actorId?: string) {
    await this.assertPermission(actorId, "contacts.edit");
    const contact = await this.prisma.customerContact.findFirst({ where: { id: contactId, customerId } });
    if (!contact) throw new NotFoundException(`Customer contact ${contactId} not found`);
    await this.prisma.customerContact.delete({ where: { id: contactId } });
    return { id: contactId };
  }

  async setPool(id: string, pool: "public" | "private", actorId?: string) {
    await this.assertPermission(actorId, pool === "public" ? "contacts.pool.release" : "contacts.pool.claim");
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException(`Customer ${id} not found`);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.customer.update({
        where: { id },
        data: {
          pool,
          ownerId: pool === "public" ? null : actorId ?? customer.ownerId,
          enteredPrivateAt: pool === "private" ? new Date() : null,
          lastRecycledAt: pool === "public" ? new Date() : null,
          nextRecycleAt: null,
          ownerVersion: { increment: 1 },
        },
      });
      await tx.customerOwnershipHistory.create({
        data: {
          customerId: id,
          fromOwnerId: customer.ownerId,
          toOwnerId: pool === "private" ? (actorId ?? customer.ownerId) : null,
          fromPool: customer.pool,
          toPool: pool,
          operationType: pool === "public" ? "release" : "claim",
          operatorId: actorId ?? null,
        },
      });
      return updated;
    });
  }
}
