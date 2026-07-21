import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TemplatesDocument = HydratedDocument<Templates>;

@Schema({
    timestamps: true,
    versionKey: false,
})
export class Templates {
    @Prop({ required: true, unique: true })
    name!: string;

    @Prop({ required: true, name: 'repository_url' })
    repositoryUrl!: string;

    @Prop({
        name: 'created_at',
        default: Date.now,
    })
    createdAt!: Date;

    @Prop({
        name: 'updated_at'
    })
    updatedAt!: Date;
}

export const TemplatesSchema = SchemaFactory.createForClass(Templates);

export const TemplatesSchemaFactory = () => {
    const schema = TemplatesSchema;
    return schema;
};

