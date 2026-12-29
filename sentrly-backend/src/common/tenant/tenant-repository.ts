import { FilterQuery, Model, PipelineStage, UpdateQuery } from 'mongoose';
import { AppError } from '../errors/app-error';
import { getTenantFilter, TenantContext, toObjectId } from './tenant-context';

export interface ListOptions {
  filter?: FilterQuery<unknown>;
  limit?: number;
  skip?: number;
  sort?: Record<string, 1 | -1>;
}

/** Fields a client may never move or rewrite through an update payload. */
const PROTECTED_FIELDS = ['_id', 'centreId', 'createdAt', 'createdBy'];

/**
 * Base class for every centre-owned collection.
 *
 * Every read and every write is merged with the centreId taken from the tenant context,
 * so a query that forgot the filter cannot escape the centre, and a body that sends
 * another centre's id cannot widen the scope. Cross-centre access therefore looks
 * exactly like a missing record: a 404, never a 403 (a 403 would confirm the record exists).
 */
export abstract class TenantRepository<T> {
  protected constructor(
    protected readonly model: Model<T>,
    protected readonly tenant: TenantContext,
  ) {}

  protected scope(filter: FilterQuery<unknown> = {}): FilterQuery<unknown> {
    const { centreId } = getTenantFilter(this.tenant);
    const { centreId: _ignored, ...rest } = filter as Record<string, unknown>;
    return { ...rest, centreId };
  }

  async find(options: ListOptions = {}) {
    const { filter = {}, limit = 20, skip = 0, sort = { createdAt: -1 } } = options;
    return this.model
      .find(this.scope(filter))
      .sort(sort)
      .skip(skip)
      .limit(Math.min(limit, 100))
      .exec();
  }

  async findOne(filter: FilterQuery<unknown>) {
    return this.model.findOne(this.scope(filter)).exec();
  }

  async count(filter: FilterQuery<unknown> = {}): Promise<number> {
    return this.model.countDocuments(this.scope(filter)).exec();
  }

  async findById(id: string) {
    return this.model.findOne(this.scope({ _id: toObjectId(id) })).exec();
  }

  async findByIdOrFail(id: string) {
    const doc = await this.findById(id);
    if (!doc) {
      throw AppError.notFound();
    }
    return doc;
  }

  async create(data: Record<string, unknown>) {
    const { centreId } = getTenantFilter(this.tenant);
    // centreId last: whatever the client sent in the body is overwritten.
    const doc = new this.model({ ...data, centreId } as never);
    return doc.save();
  }

  async updateById(id: string, update: Record<string, unknown>) {
    return this.model
      .findOneAndUpdate(this.scope({ _id: toObjectId(id) }), this.clean(update), {
        new: true,
        runValidators: true,
      })
      .exec();
  }

  async updateByIdOrFail(id: string, update: Record<string, unknown>) {
    const doc = await this.updateById(id, update);
    if (!doc) {
      throw AppError.notFound();
    }
    return doc;
  }

  async deleteById(id: string) {
    return this.model.findOneAndDelete(this.scope({ _id: toObjectId(id) })).exec();
  }

  /** Aggregations start with the tenant $match, so a pipeline can never read across centres. */
  async aggregate<R = Record<string, unknown>>(pipeline: PipelineStage[]) {
    return this.model.aggregate<R>([{ $match: getTenantFilter(this.tenant) }, ...pipeline]).exec();
  }

  protected clean(update: Record<string, unknown>): UpdateQuery<T> {
    const copy: Record<string, unknown> = { ...update };
    for (const field of PROTECTED_FIELDS) {
      delete copy[field];
    }
    return copy as UpdateQuery<T>;
  }
}
