import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { Environment } from 'src/shared/enum/environment.enum';
import { User } from 'src/users/users.schema';
import { Microservice } from 'src/microservices/microservices.schema';
import { Job } from '../shared/job.schema';

export type DeployJobDocument = HydratedDocument<Job & DeployJob>;

/**
 * Discriminator of {@link Job}. Declares only the fields a deploy run adds — it must
 * not extend `Job`, or SchemaFactory would emit the base paths twice and
 * `model.discriminator()` would throw on the duplicates.
 */
@Schema({ timestamps: true, versionKey: false })
export class DeployJob {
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

  @Prop({ type: String, required: true, enum: Environment, name: 'target_env' })
  targetEnv!: Environment;

  @Prop({ required: true })
  version!: string;

  @Prop({ required: true })
  digest!: string;
}

export const DeployJobSchema = SchemaFactory.createForClass(DeployJob);
