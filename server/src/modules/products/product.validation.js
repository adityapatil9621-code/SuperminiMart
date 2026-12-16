import { z } from "zod";

const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),

  search: z.string().trim().max(100).optional(),

  category: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  sort: z
  .enum(["newest", "name_asc"])
  .default("newest"),
});

const productSlugSchema = z.object({
  slug: z.string().trim().min(1).max(160),
});

export function validateProductQuery(req, res, next) {
  const result = productQuerySchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid product query parameters",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  req.validatedQuery = result.data;
  return next();
}

export function validateProductSlug(req, res, next) {
  const result = productSlugSchema.safeParse(req.params);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid product slug",
    });
  }

  req.validatedParams = result.data;
  return next();
}