import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

export interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
  active: boolean;
  productCount: number;
  specTemplate: unknown;
  children: CategoryNode[];
}

export interface CategoryOption {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
  active: boolean;
  productCount: number;
  path: string;
}

type CategoryRow = {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
  active: boolean;
  specTemplate: unknown;
};

@Injectable()
export class ProductCategoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async allRows(): Promise<CategoryRow[]> {
    return this.prisma.productCategory.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        parentId: true,
        position: true,
        active: true,
        specTemplate: true,
      },
    });
  }

  private async productCounts(): Promise<Map<string, number>> {
    const rows = await this.prisma.product.groupBy({
      by: ["categoryId"],
      where: { deletedAt: null, categoryId: { not: null } },
      _count: { _all: true },
    });
    return new Map(
      rows
        .filter((r) => r.categoryId != null)
        .map((r) => [r.categoryId as string, r._count._all] as const),
    );
  }

  private subtreeIds(rows: CategoryRow[], rootId: string): string[] {
    const children = new Map<string, string[]>();
    rows.forEach((r) => {
      if (!r.parentId) return;
      const list = children.get(r.parentId) ?? [];
      list.push(r.id);
      children.set(r.parentId, list);
    });
    const result: string[] = [];
    const stack = [rootId];
    while (stack.length) {
      const id = stack.pop()!;
      result.push(id);
      stack.push(...(children.get(id) ?? []));
    }
    return [...new Set(result)];
  }

  /** 返回多级分类树（含停用节点与产品数；前端按 active 控制可选状态）。 */
  async listTree(): Promise<CategoryNode[]> {
    const [all, counts] = await Promise.all([this.allRows(), this.productCounts()]);
    const byId = new Map<string, CategoryNode>();
    all.forEach((c) =>
      byId.set(c.id, {
        id: c.id,
        name: c.name,
        parentId: c.parentId,
        position: c.position,
        active: c.active,
        productCount: counts.get(c.id) ?? 0,
        specTemplate: c.specTemplate,
        children: [],
      }),
    );
    const roots: CategoryNode[] = [];
    byId.forEach((node) => {
      if (node.parentId && byId.has(node.parentId)) {
        byId.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }

  /** 扁平选项：只返回启用分类，带完整路径，供前端树形选择器使用。 */
  async listOptions(): Promise<CategoryOption[]> {
    const [all, counts] = await Promise.all([this.allRows(), this.productCounts()]);
    const byId = new Map(all.map((c) => [c.id, c]));
    const pathOf = (id: string): string => {
      const parts: string[] = [];
      const seen = new Set<string>();
      let current: CategoryRow | undefined = byId.get(id);
      while (current && !seen.has(current.id)) {
        seen.add(current.id);
        parts.unshift(current.name);
        current = current.parentId ? byId.get(current.parentId) : undefined;
      }
      return parts.join(" / ");
    };
    return all
      .filter((c) => c.active)
      .map((c) => ({
        id: c.id,
        name: c.name,
        parentId: c.parentId,
        position: c.position,
        active: c.active,
        productCount: counts.get(c.id) ?? 0,
        path: pathOf(c.id),
      }));
  }

  private async assertParent(parentId?: string | null, selfId?: string) {
    if (!parentId) return;
    const parent = await this.prisma.productCategory.findUnique({
      where: { id: parentId },
      select: { id: true, active: true },
    });
    if (!parent) throw new BadRequestException("父级分类不存在");
    if (!parent.active) throw new BadRequestException("父级分类已停用");
    if (selfId) {
      const rows = await this.allRows();
      const descendants = new Set(this.subtreeIds(rows, selfId));
      if (parentId === selfId || descendants.has(parentId)) {
        throw new BadRequestException("不能将分类移动到自身或其子分类下");
      }
    }
  }

  async create(dto: {
    name: string;
    parentId?: string | null;
    position?: number;
    active?: boolean;
    specTemplate?: unknown;
  }) {
    await this.assertParent(dto.parentId ?? null);
    return this.prisma.productCategory.create({
      data: {
        name: dto.name,
        parentId: dto.parentId ?? null,
        position: dto.position ?? 0,
        active: dto.active ?? true,
        specTemplate: (dto.specTemplate as never) ?? undefined,
      },
    });
  }

  async update(
    id: string,
    dto: {
      name?: string;
      parentId?: string | null;
      position?: number;
      active?: boolean;
      specTemplate?: unknown;
    },
  ) {
    const exists = await this.prisma.productCategory.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException(`Category ${id} not found`);
    if (dto.parentId === id) {
      throw new BadRequestException("不能将分类设为自身的父级");
    }
    if (dto.parentId !== undefined) await this.assertParent(dto.parentId, id);
    return this.prisma.productCategory.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
        ...(dto.position !== undefined ? { position: dto.position } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.specTemplate !== undefined
          ? { specTemplate: dto.specTemplate as never }
          : {}),
      },
    });
  }

  /** 删除前检查子分类与关联产品；有关联数据一律拒绝，避免误删历史。 */
  async remove(id: string) {
    const exists = await this.prisma.productCategory.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException(`Category ${id} not found`);
    const rows = await this.allRows();
    const ids = this.subtreeIds(rows, id);
    const childCount = await this.prisma.productCategory.count({
      where: { parentId: id },
    });
    if (childCount) throw new BadRequestException("该分类仍有子分类，不能删除");
    const productCount = await this.prisma.product.count({
      where: { categoryId: { in: ids }, deletedAt: null },
    });
    if (productCount) {
      throw new BadRequestException(`该分类已关联 ${productCount} 个产品，不能删除`);
    }
    await this.prisma.productCategory.delete({ where: { id } });
    return { ok: true };
  }

  /** 分类关联产品（含子分类），供详情 / 列表筛选复用。 */
  async listCategoryProducts(id: string) {
    const exists = await this.prisma.productCategory.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException(`Category ${id} not found`);
    const rows = await this.allRows();
    const ids = this.subtreeIds(rows, id);
    return this.prisma.product.findMany({
      where: { categoryId: { in: ids }, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        productNo: true,
        name: true,
        namePending: true,
        activeStatus: true,
        customMode: true,
        processes: true,
        audience: true,
        image: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}
