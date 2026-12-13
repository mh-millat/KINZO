import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import {
    getCachedStorefrontData,
    invalidateStorefrontCache,
    STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";
import type { NextRequest } from "next/server";
import type {
    CreateCategoryInput,
    UpdateCategoryInput,
} from "./category-validation.schema";

type CategoryDocument = Document & {
    _id: ObjectId;
    name: string;
    slug: string;
    description?: string | null;
    imageUrl?: string | null;
    imagePublicId?: string | null;
    bannerUrl?: string | null;
    bannerPublicId?: string | null;
    parentId?: ObjectId | null;
    isActive: boolean;
    showInCollection?: boolean;
    showOnHome?: boolean;
    sortOrder: number;
    sizeType?: "NONE" | "CLOTHING" | "FOOTWEAR";
    sizes?: string[];
    createdAt: Date;
    updatedAt: Date;
};

export class CategoryError extends Error {
    constructor(message: string, public statusCode: number = 400) {
        super(message);
        this.name = "CategoryError";
    }
}

function isDuplicateKeyError(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
    );
}

function serializeCategory(category: CategoryDocument) {
    return {
        ...category,
        _id: category._id.toString(),
        parentId: category.parentId?.toString() ?? null,
        showInCollection: category.showInCollection !== false,
        showOnHome: category.showOnHome !== false,
        sizeType: category.sizeType ?? "NONE",
        sizes: category.sizes ?? [],
    };
}

export async function createCategory(
    input: CreateCategoryInput,
    userId: string,
    request: NextRequest,
) {
    const id = new ObjectId();
    const now = new Date();

    const category: CategoryDocument = {
        _id: id,
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        imagePublicId: input.imagePublicId ?? null,
        bannerUrl: input.bannerUrl ?? null,
        bannerPublicId: input.bannerPublicId ?? null,
        parentId: input.parentId ? new ObjectId(input.parentId) : null,
        isActive: input.isActive,
        showInCollection: input.showInCollection,
        showOnHome: input.showOnHome,
        sortOrder: input.sortOrder,
        sizeType: input.sizeType,
        sizes: input.sizes,
        createdAt: now,
        updatedAt: now,
    };

    try {
        await runMongoTransaction(async (session) => {
            const categories = await getCollection<CategoryDocument>("categories");

            if (category.parentId) {
                const parentLock = await categories.updateOne(
                    { _id: category.parentId },
                    { $inc: { hierarchyLockVersion: 1 } },
                    { session },
                );

                if (parentLock.matchedCount !== 1) {
                    throw new CategoryError("Parent category not found", 404);
                }
            }

            await categories.insertOne(category, { session });

            await writeAdminAuditLog({
                actorUserId: userId,
                action: "CATEGORY_CREATED",
                resourceType: "CATEGORY",
                resourceId: id.toString(),
                description: "Category created",
                request,
                session,
            });
        });
    } catch (error) {
        if (error instanceof CategoryError) throw error;
        if (isDuplicateKeyError(error)) {
            throw new CategoryError("A category with this slug already exists", 409);
        }
        throw error;
    }

    await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.CATEGORIES);

    return serializeCategory(category);
}

export async function getCategoryById(categoryId: string) {
    if (!ObjectId.isValid(categoryId)) {
        throw new CategoryError("Invalid category ID");
    }

    const categories = await getCollection<CategoryDocument>("categories");
    const category = await categories.findOne({ _id: new ObjectId(categoryId) });

    if (!category) {
        throw new CategoryError("Category not found", 404);
    }

    return serializeCategory(category);
}

export async function getCategories() {
    const categories = await getCollection<CategoryDocument>("categories");
    const result = await categories.find({}).sort({ sortOrder: 1, name: 1 }).toArray();
    return result.map(serializeCategory);
}

export async function getActiveCategories() {
    return getCachedStorefrontData(
        STOREFRONT_CACHE_KEYS.CATEGORIES,
        60,
        async () => {
            const categories = await getCollection<CategoryDocument>("categories");
            const result = await categories
                .find({ isActive: true })
                .sort({ sortOrder: 1, name: 1 })
                .toArray();
            return result.map(serializeCategory);
        },
    );
}

export async function updateCategory(
    categoryId: string,
    input: UpdateCategoryInput,
    userId: string,
    request: NextRequest,
) {
    if (!ObjectId.isValid(categoryId)) {
        throw new CategoryError("Invalid category ID");
    }

    const id = new ObjectId(categoryId);
    const updateData: Record<string, unknown> = { updatedAt: new Date() };

    if (input.name !== undefined) updateData.name = input.name;
    if (input.slug !== undefined) updateData.slug = input.slug;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.imageUrl !== undefined) updateData.imageUrl = input.imageUrl;
    if (input.imagePublicId !== undefined) updateData.imagePublicId = input.imagePublicId;
    if (input.bannerUrl !== undefined) updateData.bannerUrl = input.bannerUrl;
    if (input.bannerPublicId !== undefined) updateData.bannerPublicId = input.bannerPublicId;
    if (input.isActive !== undefined) updateData.isActive = input.isActive;
    if (input.sortOrder !== undefined) updateData.sortOrder = input.sortOrder;
    if (input.sizeType !== undefined) updateData.sizeType = input.sizeType;
    if (input.sizes !== undefined) updateData.sizes = input.sizes;

    if (input.parentId !== undefined) {
        updateData.parentId = input.parentId ? new ObjectId(input.parentId) : null;
    }

    try {
        const updatedCategory = await runMongoTransaction(async (session) => {
            const categories = await getCollection<CategoryDocument>("categories");

            const categoryLock = await categories.updateOne(
                { _id: id },
                { $inc: { hierarchyLockVersion: 1 } },
                { session },
            );

            if (categoryLock.matchedCount !== 1) {
                throw new CategoryError("Category not found", 404);
            }

            const existing = await categories.findOne({ _id: id }, { session });
            if (!existing) throw new CategoryError("Category not found", 404);

            if (input.parentId !== undefined) {
                const oldParentId = existing.parentId ?? null;
                const newParentId = input.parentId ? new ObjectId(input.parentId) : null;

                if (oldParentId && (!newParentId || !oldParentId.equals(newParentId))) {
                    const oldParentLock = await categories.updateOne(
                        { _id: oldParentId },
                        { $inc: { hierarchyLockVersion: 1 } },
                        { session },
                    );

                    if (oldParentLock.matchedCount !== 1) {
                        throw new CategoryError("Existing parent category not found", 409);
                    }
                }
            }

            if (input.parentId !== undefined && input.parentId !== null) {
                const parentId = new ObjectId(input.parentId);

                if (parentId.equals(id)) {
                    throw new CategoryError("A category cannot be its own parent");
                }

                const parentLock = await categories.updateOne(
                    { _id: parentId },
                    { $inc: { hierarchyLockVersion: 1 } },
                    { session },
                );

                if (parentLock.matchedCount !== 1) {
                    throw new CategoryError("Parent category not found", 404);
                }

                const visited = new Set<string>([id.toString()]);
                let ancestorId: ObjectId | null = parentId;

                while (ancestorId) {
                    const ancestorKey = ancestorId.toString();

                    if (visited.has(ancestorKey)) {
                        throw new CategoryError(
                            "Category hierarchy cannot contain a cycle",
                        );
                    }

                    visited.add(ancestorKey);

                    const ancestor: { parentId?: ObjectId | null } | null = await categories.findOne(
                        { _id: ancestorId },
                        { session, projection: { parentId: 1 } },
                    );

                    if (!ancestor) {
                        throw new CategoryError("Parent category not found", 404);
                    }

                    ancestorId = ancestor.parentId ?? null;
                }
            }

            await categories.updateOne(
                { _id: id },
                { $set: updateData },
                { session },
            );

            const updated = await categories.findOne({ _id: id }, { session });

            if (!updated) {
                throw new CategoryError("Unable to retrieve updated category", 500);
            }

            await writeAdminAuditLog({
                actorUserId: userId,
                action: "CATEGORY_UPDATED",
                resourceType: "CATEGORY",
                resourceId: id.toString(),
                description: "Category updated",
                request,
                session,
            });

            const updatedDoc = serializeCategory(updated);
            return updatedDoc;
        });
        await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.CATEGORIES);
        return updatedCategory;
    } catch (error) {
        if (error instanceof CategoryError) throw error;
        if (isDuplicateKeyError(error)) {
            throw new CategoryError("A category with this slug already exists", 409);
        }
        throw error;
    }
}

export async function deleteCategory(
    categoryId: string,
    userId: string,
    request: NextRequest,
) {
    if (!ObjectId.isValid(categoryId)) {
        throw new CategoryError("Invalid category ID");
    }

    const id = new ObjectId(categoryId);

    await runMongoTransaction(async (session) => {
        const categories = await getCollection<CategoryDocument>("categories");

        const categoryLock = await categories.updateOne(
            { _id: id },
            {
                $inc: {
                    hierarchyLockVersion: 1,
                    productCreateLockVersion: 1,
                },
            },
            { session },
        );

        if (categoryLock.matchedCount !== 1) {
            throw new CategoryError("Category not found", 404);
        }

        const childExists = await categories.findOne(
            { parentId: id },
            { session, projection: { _id: 1 } },
        );

        if (childExists) {
            throw new CategoryError(
                "Remove or reassign child categories first",
                409,
            );
        }

        const products = await getCollection("products");
        const productExists = await products.findOne(
            { categoryId: id },
            { session, projection: { _id: 1 } },
        );

        if (productExists) {
            throw new CategoryError(
                "This category contains products. Deactivate it instead.",
                409,
            );
        }

        await categories.deleteOne({ _id: id }, { session });

        await writeAdminAuditLog({
            actorUserId: userId,
            action: "CATEGORY_DELETED",
            resourceType: "CATEGORY",
            resourceId: id.toString(),
            description: "Category deleted",
            request,
            session,
        });
    });

    await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.CATEGORIES);

    return { id: categoryId };
}
