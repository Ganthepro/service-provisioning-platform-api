import { Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Job } from '../shared/job.schema';

export type DestroyJobDocument = HydratedDocument<Job & DestroyJob>;

/**
 * Discriminator of {@link Job}. A destroy run needs nothing beyond the base
 * `serviceName`, but it is still registered so `type: 'destroy'` is a real
 * discriminator rather than a gap in the union.
 */
@Schema({ timestamps: true, versionKey: false })
export class DestroyJob {}

export const DestroyJobSchema = SchemaFactory.createForClass(DestroyJob);
