import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { User } from 'src/users/users.schema';
import { Microservice } from 'src/microservices/microservices.schema';
import { Templates } from 'src/templates/templates.schema';
import { Job } from '../shared/job.schema';

export type InitializeJobDocument = HydratedDocument<Job & InitializeJob>;

/** Discriminator of {@link Job}; declares only what an initialize run adds. */
@Schema({ timestamps: true, versionKey: false })
export class InitializeJob {
  // Created by InitializeJobService before the trigger, so it is always present.
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Microservice.name,
    required: true,
  })
  service!: Microservice;

  // TODO: derive from the authenticated user once auth lands.
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: User.name,
    required: true,
    name: 'triggered_by',
  })
  triggeredBy!: Types.ObjectId;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Templates.name,
    required: true,
  })
  template!: Types.ObjectId;
}

export const InitializeJobSchema = SchemaFactory.createForClass(InitializeJob);
