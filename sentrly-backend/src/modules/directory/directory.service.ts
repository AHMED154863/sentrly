import { Types } from 'mongoose';
import { Centre } from '../centres/centre.model';
import { Group } from '../groups/group.model';

export interface DirectoryQuery {
  subjectId?: string;
  gradeId?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  page: number;
  limit: number;
}

/**
 * Public directory: published centres only, and only the fields a centre agreed to
 * publish. Phone numbers are never returned here - the privacy section of the spec
 * is explicit about that, and the contact details stay behind a signed-in account.
 */
const PUBLIC_FIELDS = {
  name: 1,
  slug: 1,
  address: 1,
  location: 1,
};

export async function searchCentres(query: DirectoryQuery) {
  const baseMatch: Record<string, unknown> = { isPublished: true };

  if (query.subjectId || query.gradeId) {
    const groupFilter: Record<string, unknown> = {};
    if (query.subjectId) groupFilter.subjectId = new Types.ObjectId(query.subjectId);
    if (query.gradeId) groupFilter.gradeId = new Types.ObjectId(query.gradeId);
    const centreIds = await Group.distinct('centreId', groupFilter).exec();
    baseMatch._id = { $in: centreIds };
  }

  const skip = (query.page - 1) * query.limit;

  if (query.lat !== undefined && query.lng !== undefined) {
    // $geoNear is the geospatial query from the spec: 2dsphere index, sorted by distance.
    const rows = await Centre.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [query.lng, query.lat] },
          distanceField: 'distanceMeters',
          maxDistance: query.radiusMeters ?? 5000,
          spherical: true,
          query: baseMatch,
        },
      },
      { $skip: skip },
      { $limit: query.limit },
      { $project: { ...PUBLIC_FIELDS, distanceMeters: 1 } },
    ]);
    const total = rows.length;
    return { items: rows, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
  }

  const [items, total] = await Promise.all([
    Centre.find(baseMatch).select('name slug address location').sort({ name: 1 }).skip(skip).limit(query.limit).lean().exec(),
    Centre.countDocuments(baseMatch).exec(),
  ]);

  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getPublicCentre(id: string) {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  return Centre.findOne({ _id: id, isPublished: true }).select('name slug address location').lean().exec();
}
