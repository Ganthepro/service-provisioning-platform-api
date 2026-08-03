import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';
import { Microservice } from 'src/microservices/microservices.schema';
import { Job } from '../shared/job.schema';

export type BuildJobDocument = HydratedDocument<Job & BuildJob>;

/** Discriminator of {@link Job}; declares only what a build run adds. */
@Schema({ timestamps: true, versionKey: false })
export class BuildJob {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Microservice.name,
    required: true,
  })
  service!: Microservice;

  @Prop({ required: true })
  version!: string;

  @Prop({ required: true })
  branch!: string;
}

export const BuildJobSchema = SchemaFactory.createForClass(BuildJob);
