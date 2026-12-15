import "server-only";

import { ObjectId, type AnyBulkWriteOperation, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import type {
    AddCartItemInput,
    UpdateCartItemInput,
} from "./cart-validation.schema";

type CartDocument = Document & {
    _id: ObjectId;
    userId: ObjectId;
    expiresAt?: Date | null;
};

type CartItemDocument = Document & {
    _id: ObjectId;
    cartId: ObjectId;
    productId: ObjectId;
    variantId?: ObjectId | null;
    quantity: number;
    unitPriceMinor: number;
    productNameSnapshot: string;
    imageSnapshot?: string | null;
};

type ProductDocument = Document & {
    _id: ObjectId;
    name: string;
    categoryId: ObjectId;
    basePriceMinor: number;
    currency: string;
    status: string;
};

type VariantDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    variantName: string;
    priceMinor: number;
    isActive: boolean;
};

type InventoryDocument = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
};

export class CartError extends Error {
    constructor(
        message: string,
        public statusCode: number = 400
    ) {
        super(message);
        this.name = "CartError";
    }
}

async function getOrCreateCart(
    userId: string
): Promise<CartDocument> {
    if (!ObjectId.isValid(userId)) {
        throw new CartError("Invalid user ID");
    }

    const userObjectId = new ObjectId(userId);
    const carts = await getCollection<CartDocument>("carts");
    const now = new Date();

    await carts.updateOne(
        { userId: userObjectId },
        {
            $setOnInsert: {
                userId: userObjectId,
                createdAt: now,
                updatedAt: now,
            },
        },
        { upsert: true }
    );

    const cart = await carts.findOne({
        userId: userObjectId,
    });

    if (!cart) {
        throw new CartError("Unable to create cart", 500);
    }

    return cart;
}

async function getAvailableStock(
    productId: ObjectId,
    variantId: ObjectId | null
): Promise<number> {
    const inventory =
        await getCollection<InventoryDocument>("inventory");

    const stock = await inventory.findOne({
        productId,
        variantId,
    });

    if (
        !stock ||
        !Number.isSafeInteger(stock.availableQty) ||
        stock.availableQty < 0
    ) {
        return 0;
    }

    return stock.availableQty;
}

async function getProductImage(
    productId: ObjectId,
    variantId: ObjectId | null
): Promise<string | null> {
    const images = await getCollection("product_images");

    if (variantId) {
        const variantImage = await images.findOne(
            {
                productId,
                variantId,
                isPrimary: true,
            },
            { sort: { sortOrder: 1 } }
        );

        if (variantImage) {
            return variantImage.imageUrl ?? null;
        }
    }

    const productImage = await images.findOne(
        {
            productId,
            variantId: null,
            isPrimary: true,
        },
        { sort: { sortOrder: 1 } }
    );

    return productImage?.imageUrl ?? null;
}
async function incrementExistingItem(
    itemId: ObjectId,
    cartId: ObjectId,
    quantity: number,
    availableQty: number,
    unitPriceMinor: number,
    productNameSnapshot: string,
    imageSnapshot: string | null
): Promise<boolean> {
    const items =
        await getCollection<CartItemDocument>("cart_items");

    const result = await items.updateOne(
        {
            _id: itemId,
            cartId,
            quantity: { $lte: availableQty - quantity },
        },
        {
            $inc: { quantity },
            $set: {
                unitPriceMinor,
                productNameSnapshot,
                imageSnapshot,
                updatedAt: new Date(),
            },
        }
    );

    return result.modifiedCount === 1;
}

export async function getCart(userId: string) {
    const cart = await getOrCreateCart(userId);

    type ProductImageDocument = Document & {
        productId: ObjectId;
        variantId?: ObjectId | null;
        imageUrl?: string | null;
        isPrimary: boolean;
        sortOrder: number;
    };

    const [itemsCollection, products, variants, inventory, images] = await Promise.all([
        getCollection<CartItemDocument>("cart_items"),
        getCollection<ProductDocument>("products"),
        getCollection<VariantDocument>("product_variants"),
        getCollection<InventoryDocument>("inventory"),
        getCollection<ProductImageDocument>("product_images"),
    ]);

    const storedItems = await itemsCollection
        .find({ cartId: cart._id })
        .sort({ createdAt: -1 })
        .toArray();

    const productIds = [
        ...new Map(
            storedItems.map((item) => [
                item.productId.toString(),
                item.productId,
            ])
        ).values(),
    ];

    let productDocs: ProductDocument[] = [];
    let variantDocs: VariantDocument[] = [];
    let inventoryDocs: InventoryDocument[] = [];
    let imageDocs: ProductImageDocument[] = [];

    if (productIds.length > 0) {
        [productDocs, variantDocs, inventoryDocs, imageDocs] =
            await Promise.all([
                products.find(
                    { _id: { $in: productIds }, status: "PUBLISHED" },
                    { projection: { _id: 1, name: 1, categoryId: 1, basePriceMinor: 1, currency: 1 } },
                ).toArray(),

                variants.find(
                    { productId: { $in: productIds } },
                    { projection: { _id: 1, productId: 1, variantName: 1, priceMinor: 1, isActive: 1 } },
                ).toArray(),

                inventory.find(
                    { productId: { $in: productIds } },
                    { projection: { productId: 1, variantId: 1, availableQty: 1 } },
                ).toArray(),

                images.find(
                    { productId: { $in: productIds }, isPrimary: true },
                    { projection: { productId: 1, variantId: 1, imageUrl: 1, isPrimary: 1, sortOrder: 1 } },
                )
                    .sort({ sortOrder: 1 })
                    .toArray(),
            ]);
    }

    const productById = new Map(
        productDocs.map((product) => [
            product._id.toString(),
            product,
        ])
    );

    const variantById = new Map(
        variantDocs.map((variant) => [
            variant._id.toString(),
            variant,
        ])
    );

    const variantCounts = new Map<string, number>();

    for (const variant of variantDocs) {
        const key = variant.productId.toString();
        variantCounts.set(key, (variantCounts.get(key) ?? 0) + 1);
    }

    const makeKey = (
        productId: ObjectId,
        variantId: ObjectId | null
    ) =>
        `${productId.toString()}:${variantId?.toString() ?? "null"}`;

    const stockByKey = new Map<string, number>();

    for (const stock of inventoryDocs) {
        const availableQty =
            Number.isSafeInteger(stock.availableQty) &&
            stock.availableQty >= 0
                ? stock.availableQty
                : 0;

        stockByKey.set(
            makeKey(stock.productId, stock.variantId ?? null),
            availableQty
        );
    }

    const primaryImageByKey = new Map<string, string | null>();

    for (const image of imageDocs) {
        const key = makeKey(
            image.productId,
            image.variantId ?? null
        );

        if (!primaryImageByKey.has(key)) {
            primaryImageByKey.set(key, image.imageUrl ?? null);
        }
    }

    const snapshotUpdates: AnyBulkWriteOperation<CartItemDocument>[] = [];

    const items = storedItems.map((item) => {
        const unavailable = (
            availabilityReason: string,
            availableQty = 0
        ) => ({
            ...item,
            isAvailable: false,
            availabilityReason,
            availableQty,
        });

        const product = productById.get(item.productId.toString());

        if (!product) {
            return unavailable("Product is unavailable");
        }

        if (product.currency !== "BDT") {
            return unavailable(
                "Product currency is not supported"
            );
        }

        let unitPriceMinor = product.basePriceMinor;
        let productNameSnapshot = product.name;

        const totalVariants =
            variantCounts.get(item.productId.toString()) ?? 0;

        if (totalVariants > 0 && !item.variantId) {
            return unavailable(
                "Please select a product variant"
            );
        }

        if (item.variantId) {
            const variant = variantById.get(
                item.variantId.toString()
            );

            if (
                !variant ||
                !variant.productId.equals(item.productId) ||
                !variant.isActive
            ) {
                return unavailable(
                    "Product variant is unavailable"
                );
            }

            unitPriceMinor = variant.priceMinor;
            productNameSnapshot =
                `${product.name} - ${variant.variantName}`;
        }

        if (
            !Number.isSafeInteger(unitPriceMinor) ||
            unitPriceMinor < 0
        ) {
            return unavailable("Product price is invalid");
        }

        const variantId = item.variantId ?? null;
        const availableQty =
            stockByKey.get(makeKey(item.productId, variantId)) ?? 0;

        const variantImageKey = makeKey(
            item.productId,
            variantId
        );

        const productImageKey = makeKey(item.productId, null);

        const imageSnapshot =
            variantId && primaryImageByKey.has(variantImageKey)
                ? primaryImageByKey.get(variantImageKey) ?? null
                : primaryImageByKey.get(productImageKey) ?? null;

        const snapshotChanged =
            item.unitPriceMinor !== unitPriceMinor ||
            item.productNameSnapshot !== productNameSnapshot ||
            (item.imageSnapshot ?? null) !== imageSnapshot;

        if (snapshotChanged) {
            snapshotUpdates.push({
                updateOne: {
                    filter: {
                        _id: item._id,
                        cartId: cart._id,
                    },
                    update: {
                        $set: {
                            unitPriceMinor,
                            productNameSnapshot,
                            imageSnapshot,
                            updatedAt: new Date(),
                        },
                    },
                },
            });
        }

        if (availableQty < item.quantity) {
            return {
                ...item,
                categoryId: product.categoryId?.toString(),
                unitPriceMinor,
                productNameSnapshot,
                imageSnapshot,
                isAvailable: false,
                availabilityReason: "Insufficient stock",
                availableQty,
            };
        }

        return {
            ...item,
            categoryId: product.categoryId?.toString(),
            unitPriceMinor,
            productNameSnapshot,
            imageSnapshot,
            isAvailable: true,
            availabilityReason: null,
            availableQty,
        };
    });

    if (snapshotUpdates.length > 0) {
        await itemsCollection.bulkWrite(snapshotUpdates, {
            ordered: false,
        });
    }

    const subtotalMinor = items.reduce(
        (total, item) =>
            total +
            (item.isAvailable
                ? item.unitPriceMinor * item.quantity
                : 0),
        0
    );

    const totalItems = items.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const availableItemsCount = items.filter(
        (item) => item.isAvailable
    ).length;

    const unavailableItemsCount =
        items.length - availableItemsCount;

    return {
        cartId: cart._id.toString(),
        currency: "BDT",
        items,
        totalItems,
        availableItemsCount,
        unavailableItemsCount,
        subtotalMinor,
    };
}

export async function getCartItemCount(userId: string): Promise<number> {
    const cart = await getOrCreateCart(userId);
    const items = await getCollection<CartItemDocument>("cart_items");
    const [result] = await items.aggregate<{ totalItems: number }>([
        { $match: { cartId: cart._id } },
        { $group: { _id: null, totalItems: { $sum: "$quantity" } } },
        { $project: { _id: 0, totalItems: 1 } },
    ]).toArray();
    return result?.totalItems ?? 0;
}
export async function addCartItem(
    userId: string,
    input: AddCartItemInput
) {
    const cart = await getOrCreateCart(userId);

    const productId = new ObjectId(input.productId);

    const variantId = input.variantId
        ? new ObjectId(input.variantId)
        : null;

    const products =
        await getCollection<ProductDocument>("products");

    const product = await products.findOne({
        _id: productId,
        status: "PUBLISHED",
    });

    if (!product) {
        throw new CartError("Product is unavailable", 404);
    }

    if (product.currency !== "BDT") {
        throw new CartError(
            "Product currency is not supported"
        );
    }

    let productName = product.name;
    let unitPriceMinor = product.basePriceMinor;

    const variants =
        await getCollection<VariantDocument>("product_variants");

    const totalVariants = await variants.countDocuments({
        productId,
    });

    if (totalVariants > 0 && !variantId) {
        throw new CartError(
            "Please select a product variant",
            400
        );
    }

    if (variantId) {
        const variant = await variants.findOne({
            _id: variantId,
            productId,
            isActive: true,
        });

        if (!variant) {
            throw new CartError(
                "Product variant is unavailable",
                404
            );
        }

        productName =
            `${product.name} - ${variant.variantName}`;

        unitPriceMinor = variant.priceMinor;
    }

    if (
        !Number.isSafeInteger(unitPriceMinor) ||
        unitPriceMinor < 0
    ) {
        throw new CartError("Invalid product price");
    }

    const availableQty = await getAvailableStock(
        productId,
        variantId
    );

    if (availableQty < input.quantity) {
        throw new CartError("Insufficient stock", 409);
    }

    const items =
        await getCollection<CartItemDocument>("cart_items");

    const imageSnapshot = await getProductImage(
        productId,
        variantId
    );

    const existingItem = await items.findOne({
        cartId: cart._id,
        productId,
        variantId,
    });

    if (existingItem) {
        const updated = await incrementExistingItem(
            existingItem._id,
            cart._id,
            input.quantity,
            availableQty,
            unitPriceMinor,
            productName,
            imageSnapshot
        );

        if (!updated) {
            throw new CartError(
                "Requested quantity exceeds available stock",
                409
            );
        }
    } else {
        const now = new Date();

        try {
            await items.insertOne({
                _id: new ObjectId(),
                cartId: cart._id,
                productId,
                variantId,
                quantity: input.quantity,
                unitPriceMinor,
                productNameSnapshot: productName,
                imageSnapshot,
                createdAt: now,
                updatedAt: now,
            });
        } catch (error) {
            if (
                typeof error !== "object" ||
                error === null ||
                !("code" in error) ||
                error.code !== 11000
            ) {
                throw error;
            }

            const concurrentItem = await items.findOne({
                cartId: cart._id,
                productId,
                variantId,
            });

            if (!concurrentItem) {
                throw error;
            }

            const updated = await incrementExistingItem(
                concurrentItem._id,
                cart._id,
                input.quantity,
                availableQty,
                unitPriceMinor,
                productName,
                imageSnapshot
            );

            if (!updated) {
                throw new CartError(
                    "Requested quantity exceeds available stock",
                    409
                );
            }
        }
    }

    return getCart(userId);
}

export async function updateCartItem(
    userId: string,
    input: UpdateCartItemInput
) {
    if (!ObjectId.isValid(input.cartItemId)) {
        throw new CartError("Invalid cart item ID");
    }

    const cart = await getOrCreateCart(userId);

    const items =
        await getCollection<CartItemDocument>("cart_items");

    const item = await items.findOne({
        _id: new ObjectId(input.cartItemId),
        cartId: cart._id,
    });

    if (!item) {
        throw new CartError("Cart item not found", 404);
    }

    const products =
        await getCollection<ProductDocument>("products");

    const product = await products.findOne({
        _id: item.productId,
        status: "PUBLISHED",
    });

    if (!product) {
        throw new CartError("Product is unavailable", 404);
    }

    if (product.currency !== "BDT") {
        throw new CartError(
            "Product currency is not supported"
        );
    }

    let unitPriceMinor = product.basePriceMinor;
    let productNameSnapshot = product.name;

    const variants =
        await getCollection<VariantDocument>("product_variants");

    const totalVariants = await variants.countDocuments({
        productId: item.productId,
    });

    if (totalVariants > 0 && !item.variantId) {
        throw new CartError(
            "Please select a product variant",
            400
        );
    }

    if (item.variantId) {
        const variant = await variants.findOne({
            _id: item.variantId,
            productId: item.productId,
            isActive: true,
        });

        if (!variant) {
            throw new CartError(
                "Product variant is unavailable",
                404
            );
        }

        unitPriceMinor = variant.priceMinor;

        productNameSnapshot =
            `${product.name} - ${variant.variantName}`;
    }

    if (
        !Number.isSafeInteger(unitPriceMinor) ||
        unitPriceMinor < 0
    ) {
        throw new CartError("Invalid product price");
    }

    const availableQty = await getAvailableStock(
        item.productId,
        item.variantId ?? null
    );

    if (input.quantity > availableQty) {
        throw new CartError("Insufficient stock", 409);
    }

    const imageSnapshot = await getProductImage(
        item.productId,
        item.variantId ?? null
    );

    const result = await items.updateOne(
        {
            _id: item._id,
            cartId: cart._id,
        },
        {
            $set: {
                quantity: input.quantity,
                unitPriceMinor,
                productNameSnapshot,
                imageSnapshot,
                updatedAt: new Date(),
            },
        }
    );

    if (result.matchedCount !== 1) {
        throw new CartError(
            "Unable to update cart item",
            409
        );
    }

    return getCart(userId);
}

export async function removeCartItem(
    userId: string,
    cartItemId: string
) {
    if (!ObjectId.isValid(cartItemId)) {
        throw new CartError("Invalid cart item ID");
    }

    const cart = await getOrCreateCart(userId);

    const items =
        await getCollection<CartItemDocument>("cart_items");

    await items.deleteOne({
        _id: new ObjectId(cartItemId),
        cartId: cart._id,
    });

    return getCart(userId);
}

export async function clearCart(userId: string) {
    const cart = await getOrCreateCart(userId);

    const items =
        await getCollection<CartItemDocument>("cart_items");

    await items.deleteMany({
        cartId: cart._id,
    });

    return getCart(userId);
}


