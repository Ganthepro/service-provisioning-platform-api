import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Environment } from 'src/shared/enum/environment.enum';

export type GrafanaDocument = HydratedDocument<Grafana>;

@Schema({ timestamps: false, versionKey: false })
export class Grafana {
    @Prop({
        enum: Environment,
        type: String,
        required: true,
        unique: true,
    })
    environment!: Environment;

    @Prop({ type: String, required: true })
    _id!: string;
}

export const GrafanaSchema = SchemaFactory.createForClass(Grafana);

export const GrafanaSchemaFactory = () => {
    const schema = GrafanaSchema;
    return schema;
};