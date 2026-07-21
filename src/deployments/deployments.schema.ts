import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import { User } from 'src/users/users.schema';
import { Microservice } from 'src/microservices/microservices.schema';

export type DeploymentDocument = HydratedDocument<Deployment>;

@Schema({
    timestamps: true,
    versionKey: false,
})
export class Deployment {
    @Prop({ type: String, required: true, enum: Environment, name: 'target_env' })
    targetEnv!: Environment;

    @Prop({
        type: SchemaTypes.ObjectId,
        ref: User.name,
        required: true,
        name: 'deployed_by',
    })
    deployedBy!: Types.ObjectId;

    @Prop({
        type: SchemaTypes.ObjectId,
        ref: Microservice.name,
        required: true,
    })
    service!: Types.ObjectId;

    @Prop({ required: true })
    version!: string;

    @Prop({ required: true })
    digest!: string;

    @Prop({
        type: String,
        required: true,
        enum: Status,
        default: Status.Initializing,
    })
    status!: Status;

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

export const DeploymentSchema = SchemaFactory.createForClass(Deployment);

export const DeploymentSchemaFactory = () => {
    const schema = DeploymentSchema;
    return schema;
};
