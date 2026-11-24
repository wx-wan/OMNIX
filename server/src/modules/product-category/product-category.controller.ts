import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from "@nestjs/common";
import { MemberGuard } from "../auth/member.guard";
import { ProductCategoryService } from "./product-category.service";
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from "./dto/category.dto";

@Controller("product-categories")
export class ProductCategoryController {
  constructor(private readonly svc: ProductCategoryService) {}

  @Get()
  listTree() {
    return this.svc.listTree();
  }

  /** 树形选择器数据：仅启用分类 + 完整路径。 */
  @Get("options")
  listOptions() {
    return this.svc.listOptions();
  }

  @Get(":id/products")
  listCategoryProducts(@Param("id") id: string) {
    return this.svc.listCategoryProducts(id);
  }

  @Post()
  @UseGuards(MemberGuard)
  create(@Body() dto: CreateCategoryDto) {
    return this.svc.create(dto);
  }

  @Patch(":id")
  @UseGuards(MemberGuard)
  update(@Param("id") id: string, @Body() dto: UpdateCategoryDto) {
    return this.svc.update(id, dto);
  }

  @Delete(":id")
  @UseGuards(MemberGuard)
  remove(@Param("id") id: string) {
    return this.svc.remove(id);
  }
}
