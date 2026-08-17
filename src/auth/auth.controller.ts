import {
    Body,
    Controller,
    HttpCode,
    HttpStatus,
    Injectable,
    Post,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthResponseDto, LoginDto, RegisterDto } from './dtos';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from 'src/shared/dtos/error-response.dto';
import { Public } from 'src/shared/decorators';

@Controller('auth')
@Injectable()
@Public()
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('register')
    @ApiResponse({
        status: HttpStatus.CREATED,
        description: 'User registered successfully',
        type: AuthResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid registration payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.CONFLICT,
        description: 'Email already exists',
        type: ErrorResponseDto,
    })
    async register(@Body() registerDto: RegisterDto): Promise<AuthResponseDto> {
        const { accessToken, refreshToken, user } =
            await this.authService.register(registerDto);
        return new AuthResponseDto(accessToken, refreshToken, user);
    }

    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'User logged in successfully',
        type: AuthResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid credentials',
        type: ErrorResponseDto,
    })
    async login(@Body() loginDto: LoginDto): Promise<AuthResponseDto> {
        const { accessToken, refreshToken, user } =
            await this.authService.login(loginDto);
        return new AuthResponseDto(accessToken, refreshToken, user);
    }
}
