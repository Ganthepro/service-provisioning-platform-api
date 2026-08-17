import {
    Injectable,
    CanActivate,
    ExecutionContext,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { GLOBAL_CONFIG } from 'src/shared/constants/global-config.constant';
import { IS_PUBLIC_KEY } from 'src/shared/decorators';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthenticatedRequest, JwtPayload } from './interfaces';
import { UsersService } from 'src/users/users.service';

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        private readonly reflector: Reflector,
        private readonly usersService: UsersService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const isPublic = this.reflector.getAllAndOverride<boolean>(
            IS_PUBLIC_KEY,
            [context.getHandler(), context.getClass()],
        );
        if (isPublic) return true;
        const request: AuthenticatedRequest = context
            .switchToHttp()
            .getRequest();
        const token = this.extractTokenFromHeader(request);
        if (!token) throw new UnauthorizedException('Unauthorized access');
        try {
            request.user = await this.jwtService.verifyAsync<JwtPayload>(
                token,
                {
                    secret: this.configService.getOrThrow<string>(
                        GLOBAL_CONFIG.JWT_ACCESS_SECRET,
                    ),
                },
            );
            await this.usersService.findOne({ _id: request.user.id });
        } catch {
            throw new UnauthorizedException('Unauthorized access');
        }
        return true;
    }

    private extractTokenFromHeader(request: Request): string | undefined {
        const [type, token] = request.headers.authorization?.split(' ') ?? [];
        return type === 'Bearer' ? token : undefined;
    }
}