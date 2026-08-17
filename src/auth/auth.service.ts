import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { RegisterDto, LoginDto } from './dtos';
import { hash, verify } from 'argon2';
import { UsersService } from 'src/users/users.service';
import { User, UserDocument } from 'src/users/users.schema';
import { AuthData } from './interfaces/auth.interface';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { GLOBAL_CONFIG } from 'src/shared/constants/global-config.constant';
import { JwtPayload } from './interfaces';
import { Role } from 'src/shared/enum/role.enum';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) { }

    /**
     * `UsersService.findOne` queries with `.orFail()`, so a miss arrives as a
     * NotFoundException rather than a null. Auth needs "no such user" as a value
     * it can branch on, in both the sign-up and the sign-in path.
     */
    private async findByEmail(
        email: string,
    ): Promise<Pick<UserDocument, 'id' | keyof User> | null> {
        try {
            return await this.usersService.findOne({ email });
        } catch (error) {
            if (error instanceof NotFoundException) return null;
            throw error;
        }
    }

    async register(registerDto: RegisterDto): Promise<AuthData> {
        const existingUser = await this.findByEmail(registerDto.email);
        if (existingUser) {
            throw new ConflictException('Email already exists');
        }
        // Listed field by field so `confirmPassword` — which exists only to be
        // validated against `password` — cannot reach the model.
        const createdUser = await this.usersService.create({
            email: registerDto.email,
            firstname: registerDto.firstname,
            lastname: registerDto.lastname,
            password: await hash(registerDto.password),
        });
        return {
            accessToken: await this.generateAccessToken(createdUser.id, createdUser.role),
            refreshToken: await this.generateRefreshToken(createdUser.id),
            user: createdUser,
        };
    }

    async login(loginDto: LoginDto): Promise<AuthData> {
        const user = await this.findByEmail(loginDto.email);
        if (!user || !(await verify(user.password, loginDto.password))) {
            throw new BadRequestException('Invalid credentials');
        }
        return {
            accessToken: await this.generateAccessToken(user.id, user.role),
            refreshToken: await this.generateRefreshToken(user.id),
            user,
        };
    }

    async generateAccessToken(id: string, role: Role): Promise<string> {
        return await this.jwtService.signAsync<JwtPayload>(
            { id, role },
            {
                secret: this.configService.getOrThrow<string>(
                    GLOBAL_CONFIG.JWT_ACCESS_SECRET,
                ),
                expiresIn: '1h',
            },
        );
    }

    async generateRefreshToken(id: string): Promise<string> {
        return await this.jwtService.signAsync(
            { id },
            {
                secret: this.configService.getOrThrow<string>(
                    GLOBAL_CONFIG.JWT_REFRESH_SECRET,
                ),
                expiresIn: '3d',
            },
        );
    }
}
