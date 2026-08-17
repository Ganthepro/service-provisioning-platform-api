import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from 'src/shared/enum/role.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({
    timestamps: true,
    versionKey: false,
})
export class User {
    @Prop({ required: true })
    firstname!: string;

    @Prop({ required: true })
    password!: string;

    @Prop({ required: true })
    lastname!: string;

    @Prop({ required: true, unique: true })
    email!: string;

    @Prop({ type: String, required: true, enum: Role })
    role!: Role;

    @Prop({
        name: 'created_at',
        default: Date.now,
    })
    createdAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

export const UserSchemaFactory = () => {
    const schema = UserSchema;
    return schema;
};

