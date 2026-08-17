import { Role } from "src/shared/enum/role.enum";

export interface JwtPayload {
    id: string;
    role: Role;
}