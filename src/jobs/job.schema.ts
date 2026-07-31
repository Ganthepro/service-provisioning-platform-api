import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import { User } from 'src/users/users.schema';
import { Microservice } from 'src/microservices/microservices.schema';
import { Templates } from 'src/templates/templates.schema';
import { JobType } from './enums/job-type.enum';

export type JobDocument = HydratedDocument<Job>;

/**
 * One record per Jenkins pipeline run, across all four job types. Only the fields
 * every type shares are required; the rest are type-specific and enforced by the
 * corresponding Create*JobDto rather than by Mongo.
 */
@Schema({
    timestamps: true,
    versionKey: false,
})
export class Job {
    @Prop({ type: String, required: true, enum: JobType })
    type!: JobType;

    @Prop({
        type: String,
        required: true,
        enum: Status,
        default: Status.Pending,
    })
    status!: Status;

    // Denormalised so Jenkins params and jobUrl can be built without a populate, and
    // so initialize/destroy work when no Microservice document exists yet.
    @Prop({ required: true, name: 'service_name' })
    serviceName!: string;

    @Prop({
        type: SchemaTypes.ObjectId,
        ref: Microservice.name,
        required: false,
    })
    service?: Microservice;

    // TODO: make required once auth lands and the user comes from the request.
    @Prop({
        type: SchemaTypes.ObjectId,
        ref: User.name,
        required: false,
        name: 'triggered_by',
    })
    triggeredBy?: Types.ObjectId;

    /** deploy only */
    @Prop({ type: String, required: false, enum: Environment, name: 'target_env' })
    targetEnv?: Environment;

    /** deploy, build */
    @Prop({ required: false })
    version?: string;

    /** deploy only */
    @Prop({ required: false })
    digest?: string;

    /** build only */
    @Prop({ required: false })
    branch?: string;

    /** initialize only */
    @Prop({
        type: SchemaTypes.ObjectId,
        ref: Templates.name,
        required: false,
    })
    template?: Types.ObjectId;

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
