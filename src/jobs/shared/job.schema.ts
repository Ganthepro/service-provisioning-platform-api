import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Status } from 'src/shared/enum/status.enum';
import { JobType } from '../enums/job-type.enum';

export type JobDocument = HydratedDocument<Job>;

/**
 * Base of the job hierarchy. Every pipeline run of every type is a document in the
 * `jobs` collection; the four discriminators registered in JobModule add the fields
 * their own type requires.
 *
 * `discriminatorKey: 'type'` means Mongoose writes the JobType value into `type`
 * itself, so the field stays queryable (`GET /api/jobs?type=deploy`) without anyone
 * having to set it by hand.
 */
@Schema({
  timestamps: true,
  versionKey: false,
  discriminatorKey: 'type',
})
export class Job {
  /**
   * Supplied by Mongoose from the discriminator's registered value. Declared for
   * TypeScript only — adding a @Prop here would collide with the discriminator key.
   */
  type!: JobType;

  @Prop({
    type: String,
    required: true,
    enum: Status,
    default: Status.Pending,
  })
  status!: Status;

  // Denormalised so Jenkins params and jobUrl can be built without a populate.
  @Prop({ required: true, name: 'service_name' })
  serviceName!: string;

  // Only exists once the trigger succeeds — the document is created first.
  @Prop({
    name: 'build_number',
    type: Number,
    required: false,
  })
  buildNumber?: number;

  @Prop({
    name: 'created_at',
    default: Date.now,
  })
  createdAt!: Date;

  @Prop({
    name: 'updated_at',
  })
  updatedAt!: Date;
}

export const JobSchema = SchemaFactory.createForClass(Job);

export const JobSchemaFactory = () => {
  const schema = JobSchema;
  return schema;
};
