
import { prisma } from "../../config/database.js";

// Fields returned to the frontend
const addressSelect = {
  id: true,
  label: true,
  fullName: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  landmark: true,
  city: true,
  state: true,
  pincode: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
};

// Validate UUID route parameters
function isValidUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

// Validate address input
function validateAddress(body) {
  if (!body || typeof body !== "object") {
    return "Invalid address data.";
  }

  const requiredFields = [
    "fullName",
    "phone",
    "addressLine1",
    "city",
    "state",
    "pincode",
  ];

  for (const field of requiredFields) {
    if (
      typeof body[field] !== "string" ||
      !body[field].trim()
    ) {
      return `${field} is required.`;
    }
  }

  const phone = body.phone.replace(/[\s-]/g, "");

  if (!/^\+91[6-9]\d{9}$/.test(phone)) {
    return "Enter a valid Indian mobile number with +91.";
  }

  if (!/^\d{6}$/.test(body.pincode.trim())) {
    return "Enter a valid 6-digit pincode.";
  }

  if (body.fullName.trim().length < 2 || body.fullName.trim().length > 80) {
    return "Full name must be between 2 and 80 characters.";
  }

  if (body.addressLine1.trim().length > 180) {
    return "Address line 1 cannot exceed 180 characters.";
  }

  if (
    body.addressLine2 &&
    (typeof body.addressLine2 !== "string" ||
      body.addressLine2.trim().length > 180)
  ) {
    return "Address line 2 cannot exceed 180 characters.";
  }

  if (
    body.landmark &&
    (typeof body.landmark !== "string" ||
      body.landmark.trim().length > 120)
  ) {
    return "Landmark cannot exceed 120 characters.";
  }

  if (body.city.trim().length > 80) {
    return "City cannot exceed 80 characters.";
  }

  if (body.state.trim().length > 80) {
    return "State cannot exceed 80 characters.";
  }

  if (
    body.label !== undefined &&
    body.label !== null &&
    typeof body.label !== "string"
  ) {
    return "Invalid address label.";
  }

  return null;
}

// Normalize address data
function normalizeAddress(body) {
  return {
    label: body.label?.trim() || null,
    fullName: body.fullName.trim(),
    phone: body.phone.replace(/[\s-]/g, ""),
    addressLine1: body.addressLine1.trim(),
    addressLine2: body.addressLine2?.trim() || null,
    landmark: body.landmark?.trim() || null,
    city: body.city.trim(),
    state: body.state.trim(),
    pincode: body.pincode.trim(),
  };
}

// Check whether a pincode is serviceable
async function checkPincode(pincode) {
  return prisma.serviceablePincode.findFirst({
    where: {
      pincode,
      isActive: true,
    },
    select: {
      id: true,
    },
  });
}

// GET /api/v1/addresses
export async function getAddresses(req, res, next) {
  try {
    const addresses = await prisma.address.findMany({
      where: {
        userId: req.user.id,
      },
      select: addressSelect,
      orderBy: [
        { isDefault: "desc" },
        { createdAt: "desc" },
      ],
    });

    return res.status(200).json({
      success: true,
      addresses,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/v1/addresses
export async function createAddress(req, res, next) {
  try {
    const validationError = validateAddress(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const data = normalizeAddress(req.body);

    const serviceable = await checkPincode(data.pincode);

    if (!serviceable) {
      return res.status(400).json({
        success: false,
        code: "PINCODE_NOT_SERVICEABLE",
        message: "We currently do not deliver to this pincode.",
      });
    }

    const address = await prisma.$transaction(async (tx) => {
      const addressCount = await tx.address.count({
        where: {
          userId: req.user.id,
        },
      });

      const makeDefault =
        addressCount === 0 || req.body.isDefault === true;

      if (makeDefault) {
        await tx.address.updateMany({
          where: {
            userId: req.user.id,
            isDefault: true,
          },
          data: {
            isDefault: false,
          },
        });
      }

      return tx.address.create({
        data: {
          ...data,
          userId: req.user.id,
          isDefault: makeDefault,
        },
        select: addressSelect,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Address added successfully.",
      address,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/v1/addresses/:id
export async function updateAddress(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID.",
      });
    }

    const validationError = validateAddress(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const existingAddress = await prisma.address.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
    });

    if (!existingAddress) {
      return res.status(404).json({
        success: false,
        message: "Address not found.",
      });
    }

    const data = normalizeAddress(req.body);

    const serviceable = await checkPincode(data.pincode);

    if (!serviceable) {
      return res.status(400).json({
        success: false,
        code: "PINCODE_NOT_SERVICEABLE",
        message: "We currently do not deliver to this pincode.",
      });
    }

    const address = await prisma.address.update({
      where: {
        id: existingAddress.id,
      },
      data,
      select: addressSelect,
    });

    return res.status(200).json({
      success: true,
      message: "Address updated successfully.",
      address,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/v1/addresses/:id/default
export async function setDefaultAddress(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID.",
      });
    }

    const existingAddress = await prisma.address.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
      select: {
        id: true,
      },
    });

    if (!existingAddress) {
      return res.status(404).json({
        success: false,
        message: "Address not found.",
      });
    }

    const address = await prisma.$transaction(async (tx) => {
      await tx.address.updateMany({
        where: {
          userId: req.user.id,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });

      return tx.address.update({
        where: {
          id: existingAddress.id,
        },
        data: {
          isDefault: true,
        },
        select: addressSelect,
      });
    });

    return res.status(200).json({
      success: true,
      message: "Default address updated successfully.",
      address,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/v1/addresses/:id
export async function deleteAddress(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID.",
      });
    }

    const existingAddress = await prisma.address.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
    });

    if (!existingAddress) {
      return res.status(404).json({
        success: false,
        message: "Address not found.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.address.delete({
        where: {
          id: existingAddress.id,
        },
      });

      if (existingAddress.isDefault) {
        const nextAddress = await tx.address.findFirst({
          where: {
            userId: req.user.id,
          },
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
          },
        });

        if (nextAddress) {
          await tx.address.update({
            where: {
              id: nextAddress.id,
            },
            data: {
              isDefault: true,
            },
          });
        }
      }
    });

    return res.status(200).json({
      success: true,
      message: "Address deleted successfully.",
    });
  } catch (error) {
    if (error.code === "P2003") {
      return res.status(409).json({
        success: false,
        message: "This address is linked to an order and cannot be deleted.",
      });
    }

    next(error);
  }
}
