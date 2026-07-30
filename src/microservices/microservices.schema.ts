import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { User } from 'src/users/users.schema';
import { Templates } from 'src/templates/templates.schema';

export type MicroserviceDocument = HydratedDocument<Microservice>;

@Schema({
    timestamps: true,
    versionKey: false,
})
export class Microservice {
    @Prop({ required: true, unique: true, index: true })
    name!: string;

    @Prop({
        type: SchemaTypes.ObjectId,
        ref: User.name,
        required: true,
        name: 'created_by',
    })
    createdBy!: Types.ObjectId;

    @Prop({
        type: SchemaTypes.ObjectId,
        ref: 'Deployment',
        name: 'last_deploy',
    })
    lastDeploy?: Types.ObjectId;

    @Prop({ type: SchemaTypes.ObjectId, ref: Templates.name, required: true })
    template!: Templates;

    @Prop({ required: false, name: 'source_repo_url' })
    sourceRepoUrl?: string;

    @Prop({ required: false, name: 'config_repo_url' })
    configRepoUrl?: string;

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

export const MicroserviceSchema = SchemaFactory.createForClass(Microservice);

export const MicroserviceSchemaFactory = () => {
    const schema = MicroserviceSchema;
    return schema;
};
