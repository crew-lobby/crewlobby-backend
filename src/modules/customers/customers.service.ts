import {
  ALLOWED_IMAGE_TYPES,
  deleteAvatarIfLocal,
  detectImageType,
  saveAvatar,
} from "../../lib/uploads.js";
import { AppError } from "../../shared/errors/app-error.js";
import { CustomersRepository } from "./customers.repository.js";
import type {
  CreateCustomerInput,
  Customer,
  ListCustomersQuery,
  PaginatedResult,
  UpdateCustomerInput,
} from "./customers.types.js";

const DUPLICATE_NAME_MESSAGE = "A customer with this name already exists";

function pgCode(error: unknown): string | undefined {
  return (
    (error as { code?: string })?.code ??
    (error as { cause?: { code?: string } })?.cause?.code
  );
}

function isUniqueViolation(error: unknown): boolean {
  // Race between the pre-check and the insert/update: Postgres code 23505.
  const code =
    (error as { code?: string })?.code ??
    (error as { cause?: { code?: string } })?.cause?.code;

  return code === "23505";
}

export class CustomersService {
  constructor(
    private readonly repository = new CustomersRepository(),
  ) {}

  async create(
    organizationId: string,
    data: CreateCustomerInput,
  ): Promise<Customer> {
    if (await this.repository.nameExists(organizationId, data.name)) {
      throw new AppError(409, DUPLICATE_NAME_MESSAGE);
    }

    try {
      return await this.repository.create(organizationId, data);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, DUPLICATE_NAME_MESSAGE);
      }
      throw error;
    }
  }

  async list(
    organizationId: string,
    query: ListCustomersQuery,
  ): Promise<PaginatedResult<Customer>> {
    return this.repository.list(organizationId, query);
  }

  async getById(organizationId: string, customerId: string): Promise<Customer> {
    const customer = await this.repository.findById(organizationId, customerId);

    if (!customer) {
      throw new AppError(404, "Customer not found");
    }

    return customer;
  }

  async update(
    organizationId: string,
    customerId: string,
    data: UpdateCustomerInput,
  ): Promise<Customer> {
    if (Object.keys(data).length === 0) {
      throw new AppError(400, "No fields to update");
    }

    if (
      data.name &&
      (await this.repository.nameExists(organizationId, data.name, customerId))
    ) {
      throw new AppError(409, DUPLICATE_NAME_MESSAGE);
    }

    const previous =
      data.logoUrl !== undefined
        ? await this.repository.findById(organizationId, customerId)
        : null;

    try {
      const customer = await this.repository.update(
        organizationId,
        customerId,
        data,
      );

      if (!customer) {
        throw new AppError(404, "Customer not found");
      }

      if (previous && previous.logoUrl !== customer.logoUrl) {
        await deleteAvatarIfLocal(previous.logoUrl, customerId);
      }

      return customer;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, DUPLICATE_NAME_MESSAGE);
      }
      throw error;
    }
  }

  /**
   * Delete policy: BLOCK (not soft-delete). A customer that still has linked
   * projects cannot be removed; mark it `inactive` instead.
   */
  async delete(organizationId: string, customerId: string): Promise<void> {
    const customer = await this.getById(organizationId, customerId);

    const linkedProjects = await this.repository.countLinkedProjects(
      organizationId,
      customerId,
    );

    if (linkedProjects > 0) {
      throw new AppError(
        409,
        "This customer has linked projects and cannot be deleted. Mark it as inactive instead.",
        { linkedProjects },
      );
    }

    try {
      await this.repository.delete(organizationId, customerId);
      await deleteAvatarIfLocal(customer.logoUrl, customerId);
    } catch (error) {
      // A project was linked between the check above and the delete: the
      // database (FK RESTRICT) refuses it, and we answer the same 409.
      if (pgCode(error) === "23503") {
        throw new AppError(
          409,
          "This customer has linked projects and cannot be deleted. Mark it as inactive instead.",
        );
      }
      throw error;
    }
  }

  /** Stores an uploaded image as the customer's logo. */
  async uploadLogo(
    organizationId: string,
    customerId: string,
    data: unknown,
  ): Promise<Customer> {
    const previous = await this.getById(organizationId, customerId);

    if (!Buffer.isBuffer(data) || data.length === 0) {
      throw new AppError(
        415,
        `Send the image as the request body with one of: ${ALLOWED_IMAGE_TYPES.join(", ")}`,
      );
    }

    const type = detectImageType(data);

    if (!type) {
      throw new AppError(400, "The file must be a PNG, JPEG, WebP or GIF image");
    }

    const logoUrl = await saveAvatar(customerId, data, type.ext);
    const customer = await this.repository.update(organizationId, customerId, { logoUrl });

    if (!customer) throw new AppError(404, "Customer not found");

    await deleteAvatarIfLocal(previous.logoUrl, customerId);

    return customer;
  }
}
